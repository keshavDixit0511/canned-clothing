import { afterAll, beforeAll, expect, it, vi } from "vitest"
import { disposablePostgres } from "../disposable-postgres"
import { limitInterest } from "@/server/waitlist"

let db: Awaited<ReturnType<typeof disposablePostgres>>
vi.mock("@/server/db/prisma", () => ({ get prisma() { return db.prisma } }))

beforeAll(async () => {
  db = await disposablePostgres()
  vi.stubEnv("RELEASE_TARGET", "staging")
  vi.stubEnv("TRUSTED_CLIENT_IP_HEADER", "x-client-ip")
  vi.stubEnv("RATE_LIMIT_SECRET", "a".repeat(32))
}, 60000)
afterAll(async () => {
  vi.unstubAllEnvs()
  await db?.prisma.$disconnect()
  await db?.close()
})

it("shares the six-attempt budget across connections and resets expired counters", async () => {
  const req = (i: number) => new Request("http://localhost/", {
    headers: { "x-client-ip": "192.0.2.10", "x-forwarded-for": "192.0.2." + i },
  })
  const limits = await Promise.all(Array.from({ length: 10 }, (_, i) => limitInterest(req(i))))
  expect(limits.filter(seconds => seconds === 0)).toHaveLength(6)
  const [entry] = await db.prisma.waitlistLimit.findMany()
  expect(entry.key).not.toContain("192.0.2.10")
  await db.prisma.waitlistLimit.update({ where: { key: entry.key }, data: { expiresAt: new Date(0) } })
  expect(await limitInterest(req(1))).toBe(0)
  await expect(limitInterest(new Request("http://localhost"))).rejects.toThrow("attribution")
})
