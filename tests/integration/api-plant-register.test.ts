import { disposablePostgres } from "../disposable-postgres"
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { PrismaClient } from "@prisma/client"

let database: Awaited<ReturnType<typeof disposablePostgres>>
let prisma: PrismaClient
let viewer: string | null = null
function session() {
  if (!viewer) throw Object.assign(new Error("Sign in"), { status: 401 })
  return { userId: viewer }
}
vi.mock("@/lib/auth", () => ({
  getSession: () => viewer ? session() : null,
  requireSession: session,
  requireAdminSession() {
    if (session().userId !== "admin") throw Object.assign(new Error("Forbidden"), { status: 403 })
    return session()
  },
  isAuthError: (e: { status?: number }) => [401, 403].includes(e.status ?? 0),
}))
vi.mock("@/server/db/prisma", () => ({ get prisma() { return prisma } }))

import { POST as manage } from "@/app/api/admin/tins/route"
import { POST as register } from "@/app/api/plant/register/route"
import { GET as plants, PATCH as advance } from "@/app/api/plant/route"
import { POST as log } from "@/app/api/plant/log/route"
import { POST as legacyLog } from "@/app/api/growth/route"
import * as reminders from "@/app/api/plant/reminder/route"
import { GET as leaderboard } from "@/app/api/leaderboard/route"
import { GET as mine } from "@/app/api/leaderboard/me/route"
import { communityImpact, personalImpact } from "@/server/impact"

const base = "http://localhost/api/plant"
const post = (input: object) => new Request(base, { method: "POST", body: JSON.stringify(input) })
const scan = (code: string) => plants(new Request(base + "?qrCode=" + encodeURIComponent(code)))
const tin = (serial: string) => prisma.issuedTin.findUniqueOrThrow({ where: { serial } })
async function issue(serial: string) {
  viewer = "admin"
  expect((await manage(post({ action: "issue", serial, productId: "tee" }))).status).toBe(200)
  viewer = "owner"
  return (await tin(serial)).code
}
async function claim(serial: string) {
  const code = await issue(serial)
  const response = await register(post({ qrCode: code, seedType: "Forged", productId: "foreign" }))
  expect(response.status).toBe(201)
  const { data } = await response.json()
  expect(data).toMatchObject({ userId: "owner", productId: "tee", seedType: "Mint", stage: "SEEDED" })
  return { plantId: data.id as string, code }
}

beforeAll(async () => {
  database = await disposablePostgres()
  prisma = database.prisma
  await prisma.product.create({ data: {
    id: "tee", name: "Forest", slug: "forest", description: "Shirt", price: 1000, stock: 0, seedType: "Mint", activity: "gym",
  } })
  await prisma.user.createMany({ data: ["admin", "owner", "other"].map(id => ({
    id, name: "Private " + id, email: id + "@example.test", clerkUserId: "user_" + id,
  })) })
}, 60000)

beforeEach(async () => {
  vi.stubEnv("TIN_REGISTRY_ENABLED", "true")
  viewer = "owner"
  await prisma.$executeRaw`TRUNCATE "Plant", "IssuedTin", "Leaderboard", "Order" CASCADE`
})

afterAll(async () => {
  vi.unstubAllEnvs()
  await prisma?.$disconnect()
  await database?.close()
})

describe("issued tin lifecycle", () => {
  it("limits issue and replacement to admins and invalidates replaced or revoked codes", async () => {
    const input = { action: "issue", serial: "TIN-01", productId: "tee" }
    expect((await manage(post(input))).status).toBe(403)
    const code = await issue(input.serial)
    viewer = "admin"
    expect((await manage(post(input))).status).toBe(409)
    expect((await manage(post({ ...input, action: "replace", code }))).status).toBe(200)
    const replacement = await tin(input.serial)
    expect(replacement.code).not.toBe(code)
    expect((await scan(code)).status).toBe(404)
    expect((await register(post({ qrCode: code }))).status).toBe(409)
    expect((await manage(post({ ...input, action: "revoke", code: replacement.code }))).status).toBe(200)
    expect((await scan(replacement.code)).status).toBe(404)
    expect((await register(post({ qrCode: replacement.code }))).status).toBe(409)
    expect(await prisma.leaderboard.count()).toBe(0)
  })

  it("allows signed-out preview only and rejects unknown or unissued codes", async () => {
    const qrCode = await issue("TIN-02")
    viewer = null
    const preview = await scan(qrCode)
    expect(preview.headers.get("cache-control")).toContain("no-store")
    expect(await preview.json()).toEqual({ isOwner: false, plant: null, tin: { seedType: "Mint", product: { name: "Forest" } } })
    expect((await plants(new Request(base))).status).toBe(401)
    expect((await register(post({ qrCode }))).status).toBe(401)
    expect((await scan("invented")).status).toBe(404)
    viewer = "other"
    expect((await register(post({ qrCode: "invented" }))).status).toBe(409)
    vi.stubEnv("TIN_REGISTRY_ENABLED", "false")
    expect((await register(post({ qrCode }))).status).toBe(503)
    expect(await communityImpact()).toBeNull()
  })

  it("binds the physical tin to the issued product and seed and awards the registration once", async () => {
    const { code } = await claim("TIN-03")
    expect((await register(post({ qrCode: code }))).status).toBe(409)
    viewer = "other"
    expect((await register(post({ qrCode: code }))).status).toBe(409)
    viewer = "admin"
    expect((await manage(post({ action: "replace", serial: "TIN-03", code }))).status).toBe(409)
    expect(await prisma.plant.count()).toBe(1)
    expect(await personalImpact("owner")).toMatchObject({ registered: 1, points: 100 })
    expect(await personalImpact("other")).toMatchObject({ registered: 0, points: 0 })
  })

  it("accepts only one competing claim and rolls back a failed registration", async () => {
    const qrCode = await issue("TIN-04")
    viewer = "missing"
    expect((await register(post({ qrCode }))).status).toBe(503)
    expect((await tin("TIN-04")).claimedAt).toBeNull()
    viewer = "owner"
    const first = register(post({ qrCode }))
    viewer = "other"
    const responses = await Promise.all([first, register(post({ qrCode }))])
    expect(responses.map(r => r.status).sort()).toEqual([201, 409])
    expect(await prisma.leaderboard.count()).toBe(1)
  })

  it("protects journals and reminders, prevents duplicate awards and permits owner cancellation", async () => {
    const { plantId, code } = await claim("TIN-05")
    const note = { plantId, note: "Private note" }
    const time = new Date(Date.now() + 3600000).toISOString()
    const reminder = { plantId, time }
    expect((await log(post(note))).status).toBe(201)
    expect((await legacyLog(post(note))).status).toBe(409)
    expect((await reminders.POST(post({ plantId, time: new Date(0).toISOString() }))).status).toBe(400)
    const saved = await reminders.POST(post(reminder))
    expect(saved.status).toBe(201)
    expect((await reminders.POST(post(reminder))).status).toBe(409)
    const active = await reminders.GET(new Request(base))
    expect(await active.json()).toMatchObject({ data: [{ time, plantId }] })
    const { data } = await saved.json()
    const cancel = () => reminders.DELETE(new Request(base + "/reminder?id=" + data.id, { method: "DELETE" }))
    const owner = await (await scan(code)).json()
    expect(owner.plant.growthLogs).toHaveLength(1)
    expect(owner.plant.reminders).toHaveLength(1)
    for (const user of ["other", null]) {
      viewer = user
      expect(await (await scan(code)).json()).toEqual({
        isOwner: false, plant: { seedType: "Mint", stage: "SEEDED", product: { name: "Forest" } },
      })
      expect((await log(post(note))).status).toBe(user ? 404 : 401)
      expect((await cancel()).status).toBe(user ? 404 : 401)
      const other = await reminders.GET(new Request(base))
      if (user) expect(await other.json()).toEqual({ data: [] })
      else expect(other.status).toBe(401)
    }
    viewer = "owner"
    expect((await cancel()).status).toBe(200)
    expect(await prisma.reminder.count()).toBe(0)
    expect(await personalImpact("owner")).toMatchObject({ points: 125 })
  })

  it("counts only active claims and shipped orders, matches points and ignores stale ranks", async () => {
    const { plantId } = await claim("TIN-06")
    for (const stage of ["SPROUT", "GROWING", "MATURE"]) {
      expect((await advance(post({ plantId, stage }))).status).toBe(200)
      expect((await advance(post({ plantId, stage }))).status).toBe(409)
    }
    await prisma.leaderboard.update({ where: { userId: "owner" }, data: { rank: 99 } })
    await prisma.leaderboard.create({ data: { userId: "other", points: 180 } })
    await prisma.order.createMany({ data: (["PENDING", "CANCELLED", "PAID", "SHIPPED", "DELIVERED"] as const).map(status => ({
      userId: "owner", status, totalAmount: 1, shippingName: "Test", shippingAddr: "Test", shippingPhone: "Test",
      shippingCity: "Test", shippingZip: "Test", shippingState: "Test", shippingCountry: "India",
    })) })
    expect(await personalImpact("owner")).toEqual({ registered: 1, mature: 1, orders: 2, points: 180 })
    expect(await communityImpact()).toEqual({ registered: 1, mature: 1, growers: 1 })
    expect(await (await mine(new Request(base))).json()).toEqual({ points: 180, rank: 2 })
    const list = await (await leaderboard(new Request(base))).json()
    expect(list[1]).toEqual({ points: 180, rank: 2, plantsCount: 1, user: { name: "Grower 2", image: null } })
    await prisma.user.update({ where: { id: "owner" }, data: { disabledAt: new Date() } })
    expect(await communityImpact()).toEqual({ registered: 0, mature: 0, growers: 0 })
    await prisma.user.update({ where: { id: "owner" }, data: { disabledAt: null } })
  })
})
