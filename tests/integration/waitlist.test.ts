import { readdirSync, readFileSync } from "node:fs"
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest"
import { PGlite } from "@electric-sql/pglite"
import { PGLiteSocketServer } from "@electric-sql/pglite-socket"
import { PrismaClient } from "@prisma/client"
import { PrismaPg } from "@prisma/adapter-pg"
import { NextRequest } from "next/server"

const session = vi.hoisted(() => vi.fn())
vi.mock("@/lib/auth", () => ({
  requireAdminSession: session, requireSession: session, isAuthError: (e: { status?: number }) => !!e.status,
}))
let prisma: PrismaClient
vi.mock("@/server/db/prisma", () => ({ get prisma() { return prisma } }))
import { POST, GET } from "@/app/api/leads/route"
import { PATCH, DELETE } from "@/app/api/leads/[id]/route"
import { DELETE as removeProduct } from "@/app/api/products/[slug]/route"
import { GET as catalogue } from "@/app/api/products/route"
import * as cart from "@/app/api/cart/route"
import * as orders from "@/app/api/orders/route"
import { POST as webhook } from "@/app/api/webhooks/razorpay/route"
import { POST as expire } from "@/app/api/orders/expire/route"
import { POST as fulfil } from "@/app/api/admin/fulfilment/route"
import * as payment from "@/app/api/payment/route"

const db = new PGlite()
const server = new PGLiteSocketServer({ db, host: "127.0.0.1", port: 0 })
const base = "http://localhost/api/leads"
const form = {
  productId: "shirt", name: "Test Visitor", email: "  Visitor@example.com ", phone: "+91 98765 43210",
  consent: true, likedConcept: "MAYBE", wouldRecommend: "YES", willingToPayRange: "PRICE_1299_1599",
}
function submit(change = {}, ip = "192.0.2.1") {
  return POST(new Request(base, {
    method: "POST", body: JSON.stringify({ ...form, ...change }),
    headers: { "Content-Type": "application/json", "X-Forwarded-For": ip },
  }))
}

beforeAll(async () => {
  await db.waitReady
  for (const dir of readdirSync("prisma/migrations", { withFileTypes: true }).filter(dir => dir.isDirectory()).map(dir => dir.name).sort()) {
    // Keep this fixture at the public waitlist schema. No checkout columns exist yet.
    if (dir === "20261218000100_variant_checkout") break
    await db.exec(readFileSync("prisma/migrations/" + dir + "/migration.sql", "utf8"))
  }
  await server.start()
  prisma = new PrismaClient({ adapter: new PrismaPg({
    connectionString: "postgres://postgres@" + server.getServerConn() + "/postgres", max: 1,
  }) })
  for (const id of ["shirt", "other"]) {
    await prisma.product.create({ data: {
      id, name: "DK " + id, slug: id, description: "A test product", stock: 100, price: 1000, seedType: "Mint", activity: "gym",
    } })
  }
}, 30000)

afterAll(async () => {
  await prisma?.$disconnect()
  await server.stop()
  await db.close()
})

describe("public waitlist release", () => {
  afterEach(() => vi.unstubAllEnvs())

  it("keeps unlisted products out of the catalogue and rejects their submissions", async () => {
    vi.stubEnv("WAITLIST_PRODUCT_SLUGS", "other")
    const result = await catalogue(new NextRequest("http://localhost/api/products"))
    expect(await result.json()).toMatchObject([{ id: "other", name: "other" }])
    expect((await submit({}, "192.0.2.4")).status).toBe(404)
    expect(await prisma.productInterestLead.count()).toBe(0)
  })

  it("shows a paginated preview even when stock exists", async () => {
    const first = await catalogue(new NextRequest("http://localhost/api/products?limit=1"))
    expect(first.headers.get("X-Has-More")).toBe("true")
    expect(await first.json()).toMatchObject([{ availabilityStatus: "COMING_SOON" }])
    const second = await catalogue(new NextRequest("http://localhost/api/products?limit=1&page=2"))
    expect(second.headers.get("X-Has-More")).toBe("false")
    expect((await catalogue(new NextRequest("http://localhost/api/products?limit=-1"))).status).toBe(400)
  })

  it("blocks every purchase mutation before authentication or side effects", async () => {
    for (const handler of [cart.POST, cart.PATCH, cart.DELETE, orders.POST, orders.DELETE, payment.POST, payment.PATCH, payment.PUT, webhook, expire, fulfil]) {
      expect((await handler(new Request(base))).status).toBe(403)
    }
    expect(session).not.toHaveBeenCalled()
  })

  it("loads order history on the pre-checkout schema", async () => {
    const user = await prisma.user.create({ data: { email: "legacy@example.test" } })
    const order = await prisma.order.create({
      data: {
        userId: user.id, status: "DELIVERED", totalAmount: 1000, shippingName: "Legacy Buyer",
        shippingCity: "Mumbai", shippingPhone: "9876543210", shippingAddr: "1 Test Street",
        shippingState: "Maharashtra", shippingZip: "400001", shippingCountry: "India",
        items: { create: [{ productId: "shirt", quantity: 1, price: 1000 }] },
        payment: { create: { provider: "RAZORPAY", status: "SUCCESS", amount: 1000 } },
      },
      select: { id: true },
    })
    session.mockResolvedValueOnce({ userId: user.id })
    const result = await orders.GET(new Request(base))
    expect(result.status).toBe(200)
    expect(await result.json()).toMatchObject([{ id: order.id, status: "DELIVERED", totalAmount: 1000,
      items: [{ productId: "shirt", price: 1000 }], payment: { status: "SUCCESS" } }])
  })

  it("validates consent and product, quietly ignores bots and limits retries", async () => {
    expect((await submit({ consent: false })).status).toBe(400)
    expect((await submit({ productId: "missing" })).status).toBe(404)
    for (let i = 0; i < 6; i++) expect((await submit({ website: "spam" }, "192.0.2.2")).status).toBe(201)
    const limited = await submit({}, "192.0.2.2")
    expect(limited.status).toBe(429)
    expect(limited.headers.has("Retry-After")).toBe(true)
    expect(await prisma.productInterestLead.count()).toBe(0)
  })

  it("records a single lead, restricts staff access and preserves notes on resubmission", async () => {
    const result = await Promise.all([submit(), submit({ email: "visitor@example.com" })])
    for (const res of result) {
      expect(res.status).toBe(201)
      expect(await res.json()).toEqual({ message: "Interest received" })
    }
    const [lead] = await prisma.productInterestLead.findMany()
    expect(lead).toMatchObject({ email: "visitor@example.com", phone: "9876543210" })
    const update = () => PATCH(new Request(base + "/" + lead.id, {
      method: "PATCH", body: JSON.stringify({ status: "CONTACTED", adminNotes: "Follow up" }),
    }), { params: Promise.resolve({ id: lead.id }) })
    session.mockRejectedValue({ status: 403, message: "Forbidden" })
    expect((await GET(new NextRequest(base))).status).toBe(403)
    expect((await update()).status).toBe(403)
    session.mockResolvedValue({ role: "ADMIN" })
    expect((await update()).status).toBe(200)
    await submit({ name: "Replacement" })
    const list = await GET(new NextRequest(base))
    expect(await list.json()).toMatchObject([{ id: lead.id, name: form.name, status: "CONTACTED", adminNotes: "Follow up" }])
    expect((await removeProduct(new Request(base), { params: Promise.resolve({ slug: "shirt" }) })).status).toBe(409)
    expect((await submit({ productId: "other" }, "192.0.2.3")).status).toBe(201)
    expect(await prisma.productInterestLead.count()).toBe(2)
    const remove = () => DELETE(new Request(base), { params: Promise.resolve({ id: lead.id }) })
    session.mockRejectedValueOnce({ status: 403, message: "Forbidden" })
    expect((await remove()).status).toBe(403)
    expect((await remove()).status).toBe(204)
    expect(await prisma.productInterestLead.findMany()).toMatchObject([{ productId: "other" }])
  })
})
