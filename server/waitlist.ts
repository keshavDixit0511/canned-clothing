import { publishedProducts } from "@/server/catalogue"
import { createHash, createHmac } from "node:crypto"
import { isIP } from "node:net"
import { prisma } from "@/server/db/prisma"
import type { CreateProductInterestLeadInput } from "@/lib/validators"

// The reverse proxy must overwrite this header with one client address.
// Share counters across instances, and never retain the address in the table.
export async function limitInterest(req: Request) {
  if (!process.env.RELEASE_TARGET) return localLimit(req)
  const header = process.env.TRUSTED_CLIENT_IP_HEADER
  const secret = process.env.RATE_LIMIT_SECRET
  const ip = header && req.headers.get(header)?.trim()
  if (!ip || !isIP(ip) || !secret) throw new Error("Client attribution unavailable")
  const normalized = isIP(ip) === 6 ? new URL("http://[" + ip + "]").hostname : ip
  const key = createHmac("sha256", secret).update(normalized).digest("hex")
  const [row] = await prisma.$queryRaw<{ attempts: number, retry: number }[]>`
    INSERT INTO "WaitlistLimit" ("key", "attempts", "expiresAt")
    VALUES (${key}, 1, now() + interval '60 seconds')
    ON CONFLICT ("key") DO UPDATE SET
      "attempts" = CASE WHEN "WaitlistLimit"."expiresAt" <= now() THEN 1
                        ELSE least("WaitlistLimit"."attempts" + 1, 7) END,
      "expiresAt" = CASE WHEN "WaitlistLimit"."expiresAt" <= now() THEN EXCLUDED."expiresAt"
                         ELSE "WaitlistLimit"."expiresAt" END
    RETURNING "attempts", ceil(extract(epoch FROM "expiresAt" - now()))::int AS retry
  `
  if (row.attempts === 1) {
    await prisma.$executeRaw`DELETE FROM "WaitlistLimit" WHERE "key" IN (
      SELECT "key" FROM "WaitlistLimit" WHERE "expiresAt" <= now() LIMIT 100
    ) AND "expiresAt" <= now()`
  }
  return row.attempts > 6 ? Math.max(1, row.retry) : 0
}

// Per-process protection for the local release. Bound memory and retain no raw addresses.
const attempts = new Map<string, { until: number, count: number }>()
function localLimit(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim()
  const key = ip && isIP(ip) ? createHash("sha256").update(ip).digest("hex") : "unknown"
  const now = Date.now()
  let entry = attempts.get(key)
  if (!entry || entry.until <= now) {
    if (attempts.size >= 10000) {
      for (const [id, record] of attempts) if (record.until <= now) attempts.delete(id)
      if (attempts.size >= 10000) return 60
    }
    entry = { until: now + 60000, count: 0 }
    attempts.set(key, entry)
  }
  return ++entry.count > (key === "unknown" ? 30 : 6) ? Math.ceil((entry.until - now) / 1000) : 0
}

export async function recordInterest(data: CreateProductInterestLeadInput) {
  const { productId, name, email, phone, city, likedConcept, willingToPayRange, wouldRecommend, comment } = data
  // Keep the original answers and staff notes on retries. Serializable isolation
  // makes concurrent requests retry the read before a second insert can commit.
  for (let attempt = 0; ; attempt++) {
    try {
      return await prisma.$transaction(async tx => {
        const product = await tx.product.findUnique({ where: { id: productId, AND: publishedProducts() }, select: { id: true } })
        if (!product) return false
        const existing = await tx.productInterestLead.findFirst({
          where: { productId, email: { equals: email, mode: "insensitive" } },
          select: { id: true },
        })
        if (!existing) {
          await tx.productInterestLead.create({
            data: {
              productId, name, email, phone, city: city || null, likedConcept,
              willingToPayRange, wouldRecommend, comment: comment || null,
            },
            select: { id: true },
          })
        }
        return true
      }, { isolationLevel: "Serializable", maxWait: 15000, timeout: 10000 })
    } catch (error) {
      if (attempt >= 2 || !(error instanceof Object && "code" in error && error.code === "P2034")) throw error
    }
  }
}
