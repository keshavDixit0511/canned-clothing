import { prisma } from "@/server/db/prisma"
import { registryEnabled } from "@/server/tins"

// Public counts require both an issued label and a matching registered plant.
// Do not include unlinked sample profiles or expose customer identifiers.
export async function communityImpact() {
  if (!registryEnabled()) return null
  const [totals] = await prisma.$queryRaw<{ registered: number, growers: number, mature: number }[]>`
    SELECT COUNT(*)::int AS registered,
      COUNT(DISTINCT p."userId")::int AS growers,
      COUNT(*) FILTER (WHERE p.stage = 'MATURE')::int AS mature
    FROM "IssuedTin" t JOIN "Plant" p ON t.code = p."qrCode"
    JOIN "User" u ON u.id = p."userId"
    WHERE t."claimedAt" IS NOT NULL AND t."revokedAt" IS NULL
      AND u."disabledAt" IS NULL AND u."clerkUserId" IS NOT NULL
  `
  return totals
}

export async function personalImpact(userId: string) {
  return prisma.$transaction(async tx => {
    const registered = await tx.plant.count({ where: { userId } })
    const mature = await tx.plant.count({ where: { userId, stage: "MATURE" } })
    const orders = await tx.order.count({ where: { userId, status: { in: ["SHIPPED", "DELIVERED"] } } })
    const score = await tx.leaderboard.findUnique({ where: { userId }, select: { points: true } })
    return { registered, mature, orders, points: score?.points ?? 0 }
  }, { isolationLevel: "RepeatableRead" })
}
