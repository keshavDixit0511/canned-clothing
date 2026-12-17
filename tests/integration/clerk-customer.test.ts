import { readdirSync, readFileSync } from "node:fs"
import { createHmac, randomBytes } from "node:crypto"
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { PGlite } from "@electric-sql/pglite"
import { PGLiteSocketServer } from "@electric-sql/pglite-socket"
import { PrismaPg } from "@prisma/adapter-pg"
import { PrismaClient } from "@prisma/client"
import { NextRequest } from "next/server"

const clerk = vi.hoisted(() => ({
  auth: vi.fn(), currentUser: vi.fn(), getUser: vi.fn(),
}))
vi.mock("@clerk/nextjs/server", () => ({
  ...clerk, clerkClient: async () => ({ users: { getUser: clerk.getUser } }),
}))

// Only Clerk's network boundary is mocked. Prisma queries run against disposable
// PostgreSQL with the checked-in SQL migrations and never use DATABASE_URL.
let prisma: PrismaClient
vi.mock("@/server/db/prisma", () => ({ get prisma() { return prisma } }))

import { getSession, requireAdminSession } from "@/lib/auth"
import { POST as sync } from "@/app/api/auth/clerk-sync/route"
import { GET, PATCH } from "@/app/api/profile/route"
import { POST as webhook } from "@/app/api/webhooks/clerk/route"
import { linkCustomer, LinkError } from "@/server/auth/link-customer"

const db = new PGlite()
const server = new PGLiteSocketServer({ db, host: "127.0.0.1", port: 0 })
const secret = randomBytes(32)
const profile = "http://localhost/api/profile"
const identity = {
  id: "user_abc", firstName: "Alex", lastName: "Shah",
  primaryEmailAddress: { emailAddress: "Alex@Example.com", verification: { status: "verified" } },
  imageUrl: "", lastSignInAt: 1760000000000,
}
const activeIdentity = { ...identity, locked: false, banned: false, externalId: null }

beforeAll(async () => {
  await db.waitReady
  for (const directory of readdirSync("prisma/migrations", { withFileTypes: true })
    .filter(dir => dir.isDirectory()).map(dir => dir.name).sort()) {
    await db.exec(readFileSync(`prisma/migrations/${directory}/migration.sql`, "utf8"))
  }
  await server.start()
  const adapter = new PrismaPg({
    connectionString: `postgres://postgres@${server.getServerConn()}/postgres`, max: 1,
  })
  prisma = new PrismaClient({ adapter })
  vi.stubEnv("CLERK_WEBHOOK_SIGNING_SECRET", "whsec_" + secret.toString("base64"))
}, 30000)

afterAll(async () => {
  vi.unstubAllEnvs()
  await prisma?.$disconnect()
  await server.stop()
  await db.close()
})

beforeEach(async () => {
  await prisma.user.deleteMany()
  clerk.auth.mockResolvedValue({ userId: identity.id })
  clerk.currentUser.mockResolvedValue(identity)
  clerk.getUser.mockResolvedValue(identity)
})

function delivery(type: string, valid = true) {
  const body = JSON.stringify({ type, data: { id: identity.id }, object: "event" })
  const timestamp = String(Math.floor(Date.now() / 1000))
  const signature = createHmac("sha256", secret).update(`msg_1.${timestamp}.${body}`).digest("base64")
  return new NextRequest("http://localhost/api/webhooks/clerk", {
    method: "POST", body,
    headers: { "svix-id": "msg_1", "svix-timestamp": timestamp, "svix-signature": valid ? "v1," + signature : "invalid" },
  })
}

describe("Clerk customer lifecycle", () => {
  it("creates a passwordless customer once, saves onboarding and restores the same profile", async () => {
    const response = await sync()
    expect(await response.json()).toEqual({ needsOnboarding: true })
    expect(response.headers.get("set-cookie")).toBeNull()
    const first = await prisma.user.findFirstOrThrow()
    expect(first).toMatchObject({
      clerkUserId: identity.id, email: "alex@example.com", password: null, role: "USER",
      name: "Alex Shah", lastSignInAt: new Date(identity.lastSignInAt),
    })
    const address = {
      firstName: "Alex", lastName: "Patel", gender: "PREFER_NOT_TO_SAY",
      addressLine1: "34 Main Road", city: "Pune", state: "Maharashtra",
      country: "India", pincode: "411001", onboardingCompleted: true,
    }
    const saved = await PATCH(new Request(profile, {
      method: "PATCH", body: JSON.stringify({ ...address, role: "ADMIN" }),
    }))
    expect(saved.status).toBe(200)
    expect(await (await sync()).json()).toEqual({ needsOnboarding: false })
    const restored = await (await GET(new Request(profile))).json()
    expect(restored).toMatchObject({ ...address, id: first.id, role: "USER", name: "Alex Patel" })
    expect(restored).not.toHaveProperty("password")
    expect(await prisma.user.count()).toBe(1)
    await expect(requireAdminSession()).rejects.toMatchObject({ status: 403 })
    await prisma.user.update({ where: { id: first.id }, data: { role: "ADMIN" } })
    await expect(requireAdminSession()).resolves.toMatchObject({ userId: first.id, role: "ADMIN" })
  })

  it("supports signup and webhook races, email changes, replay and deletion", async () => {
    const results = await Promise.all([sync(), webhook(delivery("user.created")), sync()])
    expect(results.map(r => r.status)).toEqual([200, 204, 200])
    expect(await prisma.user.count()).toBe(1)
    const changed = { ...identity, primaryEmailAddress: { ...identity.primaryEmailAddress, emailAddress: "new@example.com" } }
    clerk.getUser.mockResolvedValue(changed)
    expect((await webhook(delivery("user.updated"))).status).toBe(204)
    expect((await webhook(delivery("user.created"))).status).toBe(204)
    expect((await getSession())?.email).toBe("new@example.com")
    expect((await webhook(delivery("user.deleted"))).status).toBe(204)
    expect((await webhook(delivery("user.deleted"))).status).toBe(204)
    await expect(getSession()).rejects.toMatchObject({ status: 403 })
    expect((await sync()).status).toBe(403)
  })

  it("repairs a missing customer on the first authenticated API request", async () => {
    const session = await getSession()
    expect(session?.userId).toBe((await prisma.user.findFirstOrThrow()).id)
    await getSession()
    expect(clerk.currentUser).toHaveBeenCalledTimes(1)
  })

  it("rejects forged webhook deliveries, anonymous sessions and unverified addresses", async () => {
    expect((await webhook(delivery("user.created", false))).status).toBe(400)
    expect(clerk.getUser).not.toHaveBeenCalled()
    clerk.auth.mockResolvedValueOnce({ userId: null }).mockResolvedValueOnce({ userId: null })
    expect((await sync()).status).toBe(401)
    expect((await GET(new Request(profile, { headers: { cookie: "token=legacy" } }))).status).toBe(401)
    clerk.currentUser.mockResolvedValueOnce({ ...identity, primaryEmailAddress: null })
    expect((await sync()).status).toBe(403)
    clerk.currentUser.mockResolvedValueOnce({ ...identity, id: "user_other" })
    expect((await sync()).status).toBe(401)
    expect(await prisma.user.count()).toBe(0)
  })

  it.each([null, "another_user"])("never claims an existing account by email, Clerk ID %s", async clerkUserId => {
    const admin = await prisma.user.create({ data: { clerkUserId, role: "ADMIN", email: "ALEX@example.com" } })
    expect((await sync()).status).toBe(409)
    expect(await prisma.user.findMany()).toEqual([admin])
  })

  it("previews without writing and links only the confirmed original customer", async () => {
    const original = await prisma.user.create({ data: {
      email: "ALEX@example.com", password: "retained-legacy-hash", city: "Pune", name: "Legacy",
    } })
    await linkCustomer(prisma, original.id, activeIdentity)
    expect(await prisma.user.findMany()).toEqual([original])
    await linkCustomer(prisma, original.id, activeIdentity, "ownership-confirmed")
    expect((await sync()).status).toBe(200)
    expect((await getSession())?.userId).toBe(original.id)
    expect(await prisma.user.findMany()).toMatchObject([{
      id: original.id, clerkUserId: identity.id, role: "USER", password: original.password, city: "Pune", name: "Legacy",
    }])
    await expect(linkCustomer(prisma, original.id, activeIdentity, "ownership-confirmed")).rejects.toThrow(LinkError)
  })

  it("refuses mismatched, inactive or unverified identities during manual recovery", async () => {
    const customer = await prisma.user.create({ data: { email: "alex@example.com" } })
    for (const variation of [
      { locked: true }, { banned: true }, { externalId: "different" }, { primaryEmailAddress: null },
      { primaryEmailAddress: { ...identity.primaryEmailAddress, verification: { status: "unverified" } } },
      { primaryEmailAddress: { ...identity.primaryEmailAddress, emailAddress: "other@example.com" } },
    ]) {
      await expect(linkCustomer(prisma, customer.id, { ...activeIdentity, ...variation }, "ownership-confirmed"))
        .rejects.toThrow(LinkError)
    }
    await expect(linkCustomer(prisma, "wrong-id", activeIdentity, "ownership-confirmed")).rejects.toThrow(LinkError)
    expect(await prisma.user.findMany()).toEqual([customer])
  })

  it("protects staff, disabled customers, previously linked and ambiguous rows", async () => {
    const customer = await prisma.user.create({ data: { email: "alex@example.com" } })
    const refuse = async () => {
      const before = await prisma.user.findMany({ orderBy: { id: "asc" } })
      await expect(linkCustomer(prisma, customer.id, activeIdentity, "ownership-confirmed")).rejects.toThrow(LinkError)
      expect(await prisma.user.findMany({ orderBy: { id: "asc" } })).toEqual(before)
    }
    for (const data of [{ role: "ADMIN" as const }, { disabledAt: new Date() }, { clerkUserId: "user_other" }]) {
      await prisma.user.update({ where: { id: customer.id }, data: { role: "USER", disabledAt: null, clerkUserId: null, ...data } })
      await refuse()
    }
    await prisma.user.update({ where: { id: customer.id }, data: { clerkUserId: null } })
    const second = await prisma.user.create({ data: { email: "other@example.com", clerkUserId: identity.id } })
    await refuse()
    await prisma.user.update({ where: { id: second.id }, data: { email: "ALEX@example.com" } })
    expect((await sync()).status).toBe(409)
    await prisma.user.update({ where: { id: second.id }, data: { clerkUserId: null } })
    await refuse()
  })
})
