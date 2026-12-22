import { disposablePostgres } from "../disposable-postgres"
import { afterAll, beforeEach, beforeAll, describe, expect, it, vi } from "vitest"
import { PrismaClient } from "@prisma/client"
import { createHmac, randomUUID } from "node:crypto"

const { session, admin, create, fetchPayment, fetchPayments } = vi.hoisted(() => {
  vi.stubEnv("NEXT_PUBLIC_STOREFRONT_MODE", "razorpay_test")
  return { session: vi.fn(), admin: vi.fn(), create: vi.fn(), fetchPayment: vi.fn(), fetchPayments: vi.fn() }
})
vi.mock("@/lib/auth", () => ({
  requireAdminSession: admin, requireSession: session, isAuthError: (error: { status?: number }) => error.status === 403,
}))
vi.mock("razorpay", () => ({ default: class {
  orders = { create, fetchPayments }
  payments = { fetch: fetchPayment }
} }))
let database: Awaited<ReturnType<typeof disposablePostgres>>
let prisma: PrismaClient
vi.mock("@/server/db/prisma", () => ({ get prisma() { return prisma } }))
import { quote, editBasket } from "@/server/checkout/basket"
import { reserve, cancelPending, expireReservations } from "@/server/checkout/orders"
import { initiate, verifyCallback, checkOrder, reconcilePayment } from "@/server/checkout/payment"
import { fulfil, operation } from "@/server/checkout/fulfilment"
import { history } from "@/server/checkout/history"
import { createOrderSchema } from "@/lib/validators"
import type { Selection } from "@/lib/checkout"
import * as cart from "@/app/api/cart/route"
import * as orders from "@/app/api/orders/route"
import { POST as webhook } from "@/app/api/webhooks/razorpay/route"
import { POST as expire } from "@/app/api/orders/expire/route"
import { POST as manage } from "@/app/api/admin/fulfilment/route"
import * as payment from "@/app/api/payment/route"


const address = {
  shippingName: "Sample Buyer", shippingPhone: "9876543210", shippingAddr: "1 Test Street", shippingCity: "Mumbai",
  shippingState: "Maharashtra", shippingZip: "400001", shippingCountry: "India" as const,
}
const secret = randomUUID()
const webhookKey = randomUUID()
const sign = (data: string, key = secret) => createHmac("sha256", key).update(data).digest("hex")
const request = (body: unknown) => new Request("http://localhost/api", { method: "POST", body: JSON.stringify(body) })
function event(id: string, event = "payment.captured", valid = true) {
  const payload = event === "refund.processed" ? { refund: { entity: { payment_id: id } } } : { payment: { entity: { id } } }
  const body = JSON.stringify({ event, payload })
  return webhook(new Request("http://localhost/api/webhooks/razorpay", {
    method: "POST", body, headers: { "x-razorpay-signature": sign(body, valid ? webhookKey : secret) },
  }))
}
beforeAll(async () => {
  database = await disposablePostgres()
  prisma = database.prisma

  vi.stubEnv("RAZORPAY_SECRET", secret)
  vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", webhookKey)
  vi.stubEnv("WAITLIST_PRODUCT_SLUGS", "")
  await prisma.user.createMany({ data: ["one", "two"].map(id => ({ id, email: id + "@example.test" })) })
}, 60000)
afterAll(async () => {
  await prisma?.$disconnect()
  await database?.close()
  vi.unstubAllEnvs()
})


let direct: Selection
let productId: string
beforeEach(async () => {
  vi.stubEnv("RAZORPAY_KEY", "rzp_test_disposable")
  session.mockResolvedValue({ userId: "one" })
  await prisma.$executeRaw`TRUNCATE "Order", "Cart", "Product" CASCADE`
  const product = await prisma.product.create({ data: {
    name: "Shirt", slug: "shirt", description: "A test product", stock: 0, price: 1000, seedType: "Mint",
    activity: "gym", availabilityStatus: "IN_STOCK",
    variants: { create: { sku: "A", size: "M", colour: "Red", measurements: "100 cm chest", stock: 3 } },
  }, include: { variants: true } })
  productId = product.id
  direct = { variantId: product.variants[0].id, quantity: 1 }
  create.mockImplementation(async options => ({ ...options, id: "order_" + options.receipt }))
  fetchPayment.mockReset()
  fetchPayments.mockReset()
}, 20000)

const stock = async () => (await prisma.productVariant.findUniqueOrThrow({ where: { id: direct.variantId } })).stock
async function input(userId = "one", fromCart = false) {
  const selection = fromCart ? undefined : direct
  const { quoteHash } = await quote(prisma, userId, selection)
  return { ...address, requestId: randomUUID(), direct: selection, quoteHash }
}
async function start(fromCart = false) {
  const { id } = await reserve("one", await input("one", fromCart))
  const gateway = await initiate("one", id)
  const remote = { id: "pay_123", order_id: gateway.rzpOrderId, amount: 118000, currency: "INR", captured: true, status: "captured" }
  const callback = { orderId: id, rzpOrderId: remote.order_id, rzpPaymentId: remote.id, rzpSignature: sign(remote.order_id + "|" + remote.id) }
  fetchPayment.mockResolvedValue(remote)
  return { orderId: id, remote, callback }
}

describe("isolated test checkout", () => {
  it("persists edits and rejects excessive, foreign and stale updates", async () => {
    expect((await cart.POST(request(direct))).status).toBe(200)
    const item = (await quote(prisma, "one")).items[0]
    expect((await cart.POST(request({ ...direct, quantity: 3 }))).status).toBe(409)
    const line = { id: item.id, revision: item.revision }
    session.mockResolvedValueOnce({ userId: "two" })
    expect((await cart.DELETE(request(line))).status).toBe(409)
    expect((await cart.PATCH(request({ ...line, quantity: 2 }))).status).toBe(200)
    expect((await cart.DELETE(request(line))).status).toBe(409)
    expect((await quote(prisma, "one")).items[0].quantity).toBe(2)
    expect((await cart.DELETE(request({ ...line, revision: line.revision + 1 }))).status).toBe(200)
    expect((await quote(prisma, "one")).items).toEqual([])
  })

  it("rejects live keys, invalid addresses, hidden items and stale prices without reserving", async () => {
    const data = await input()
    for (const change of [{ shippingCountry: "US" }, { shippingPhone: "123" }, { shippingZip: "000000" }, { shippingAddr: "   " }]) {
      expect(createOrderSchema.safeParse({ ...data, ...change }).success).toBe(false)
    }
    vi.stubEnv("RAZORPAY_KEY", "rzp_live_invalid")
    expect((await orders.POST(request(data))).status).toBe(503)
    vi.stubEnv("WAITLIST_PRODUCT_SLUGS", "other")
    await expect(reserve("one", data)).rejects.toThrow(/unavailable/)
    vi.stubEnv("WAITLIST_PRODUCT_SLUGS", "")
    await prisma.product.update({ where: { id: productId }, data: { price: 999.99 } })
    await expect(reserve("one", data)).rejects.toThrow(/price/)
    expect(await stock()).toBe(3)
  })

  it("keeps a different cart item on Buy now, snapshots size and charges the quoted paise only once", async () => {
    const other = await prisma.product.create({ data: {
      name: "Other", slug: "other", description: "Other", stock: 0, price: 500, seedType: "Mint",
      activity: "gym", availabilityStatus: "IN_STOCK",
      variants: { create: { sku: "B", size: "L", colour: "Black", measurements: "104 cm chest", stock: 3 } },
    }, include: { variants: true } })
    await editBasket("one", { variantId: other.variants[0].id, quantity: 2 })
    const data = await input()
    const order = await (await orders.POST(request({ ...data, totalPaise: 1 }))).json()
    expect(order.status).toBe("PENDING")
    expect(await reserve("one", data)).toEqual(order)
    await expect(reserve("one", await input())).rejects.toThrow(/pending/)
    await expect(initiate("two", order.id)).rejects.toThrow()
    const first = await initiate("one", order.id)
    expect(first.amount).toBe(118000)
    expect(await initiate("one", order.id)).toEqual(first)
    expect(create).toHaveBeenCalledOnce()
    fetchPayment.mockResolvedValue({ id: "pay_1", order_id: first.rzpOrderId, amount: first.amount, currency: "INR", captured: true, status: "captured" })
    expect((await event("pay_1")).status).toBe(204)
    expect(await history("one")).toMatchObject([{ status: "PAID", subtotalPaise: 100000, taxPaise: 18000, shippingPaise: 0, totalPaise: 118000,
      items: [{ sku: "A", size: "M", colour: "Red", quantity: 1, unitPaise: 100000 }] }])
    expect(await history("two")).toEqual([])
    expect((await quote(prisma, "one")).items).toMatchObject([{ sku: "B", quantity: 2 }])
    expect(await stock()).toBe(2)
  })

  it("accepts at most one request for the final unit and releases it once on expiry", async () => {
    await fulfil({ action: "adjust", variantId: direct.variantId, previous: 3, change: -2 })
    const inputs = [await input(), await input("two")]
    const results = await Promise.allSettled(["one", "two"].map((user, i) => reserve(user, inputs[i])))
    expect(results.filter(r => r.status === "fulfilled")).toHaveLength(1)
    expect(await stock()).toBe(0)
    vi.stubEnv("ORDER_EXPIRY_SECRET", randomUUID())
    expect((await expire(request({}))).status).toBe(403)
    const later = new Date(Date.now() + 16 * 60000)
    expect(await expireReservations(later)).toBe(1)
    expect(await expireReservations(later)).toBe(0)
    expect(await stock()).toBe(1)
  })

  it("verifies signatures, currency, amount, ownership and capture before clearing the cart", async () => {
    await editBasket("one", direct)
    const { callback, remote, orderId } = await start(true)
    expect((await event(remote.id, "payment.captured", false)).status).toBe(400)
    expect((await payment.PATCH(request({ ...callback, rzpSignature: "0".repeat(64) }))).status).toBe(400)
    await expect(verifyCallback("two", callback)).rejects.toThrow()
    await expect(verifyCallback("one", { ...callback, rzpOrderId: "order_X" })).rejects.toThrow()
    expect(fetchPayment).not.toHaveBeenCalled()
    for (const mismatch of [{ amount: 1 }, { currency: "USD" }, { order_id: "order_X" }]) {
      fetchPayment.mockResolvedValueOnce({ ...remote, ...mismatch })
      await expect(verifyCallback("one", callback)).rejects.toThrow()
    }
    fetchPayment.mockResolvedValueOnce({ ...remote, status: "authorized", captured: false })
    expect(await verifyCallback("one", callback)).toBe("pending")
    expect((await quote(prisma, "one")).items).toHaveLength(1)
    expect(await (await payment.PATCH(request(callback))).json()).toEqual({ result: "paid" })
    expect((await quote(prisma, "one")).items).toHaveLength(0)
    expect((await event(remote.id)).status).toBe(204)
    await expect(cancelPending("one", orderId)).rejects.toThrow()
    expect(await stock()).toBe(2)
  })

  it("reconciles closed checkout, preserves subsequent cart edits and blocks repeated fulfilment", async () => {
    await editBasket("one", direct)
    const { orderId, remote, callback } = await start(true)
    await editBasket("one", direct)
    fetchPayments.mockResolvedValue({ items: [remote] })
    expect(await checkOrder(orderId, "one")).toBe("paid")
    expect((await quote(prisma, "one")).items[0].quantity).toBe(2)
    await expect(fulfil({ action: "dispatch", orderId, tracking: "Test 123" })).rejects.toThrow()
    await fulfil({ action: "pack", orderId })
    await expect(fulfil({ action: "pack", orderId })).rejects.toThrow()
    await fulfil({ action: "dispatch", orderId, tracking: "Test 123" })
    await fulfil({ action: "deliver", orderId })
    expect(await verifyCallback("one", callback)).toBe("paid")
    fetchPayment.mockResolvedValueOnce({ ...remote, id: "pay_2", status: "failed" })
    await event("pay_2", "payment.failed")
    expect(await history("one")).toMatchObject([{ status: "DELIVERED", tracking: "Test 123" }])
    fetchPayment.mockResolvedValue({ ...remote, status: "refunded", amount_refunded: remote.amount })
    expect((await event(remote.id, "refund.processed")).status).toBe(204)
    expect(await stock()).toBe(2)
    await fulfil({ action: "restock", orderId })
    await expect(fulfil({ action: "restock", orderId })).rejects.toThrow()
    expect(await stock()).toBe(3)
  })

  it("releases failed payment once and flags late capture for a refund without selling again", async () => {
    const { orderId, remote } = await start()
    await expect(fulfil({ action: "pack", orderId })).rejects.toThrow()
    fetchPayment.mockResolvedValueOnce({ ...remote, status: "failed", captured: false })
    expect((await event(remote.id, "payment.failed")).status).toBe(204)
    await cancelPending("one", orderId)
    expect(await stock()).toBe(3)
    expect(await reconcilePayment(remote.id)).toBe("review")
    expect(await history("one")).toMatchObject([{ status: "CANCELLED", reviewReason: expect.any(String) }])
    fetchPayment.mockResolvedValue({ ...remote, status: "refunded", amount_refunded: remote.amount })
    expect(await checkOrder(orderId)).toBe("refunded")
    expect(await stock()).toBe(3)
  })

  it("holds partial refunds for review and restocks an unshipped full refund once", async () => {
    const { orderId, remote } = await start()
    expect(await reconcilePayment(remote.id)).toBe("paid")
    fetchPayment.mockResolvedValueOnce({ ...remote, amount_refunded: 500 })
    expect(await checkOrder(orderId)).toBe("review")
    await expect(fulfil({ action: "pack", orderId })).rejects.toThrow()
    fetchPayment.mockResolvedValue({ ...remote, status: "refunded", amount_refunded: remote.amount })
    expect(await checkOrder(orderId)).toBe("refunded")
    expect(await checkOrder(orderId)).toBe("refunded")
    expect(await history("one")).toMatchObject([{ status: "CANCELLED", payment: { status: "REFUNDED" } }])
    expect(await stock()).toBe(3)
  })

  it("allows only the owner to cancel and preserves the cart for the next order", async () => {
    await editBasket("one", direct)
    const { orderId } = await start(true)
    session.mockResolvedValueOnce({ userId: "two" })
    expect((await orders.DELETE(request({ orderId }))).status).toBe(404)
    expect(await stock()).toBe(2)
    expect((await orders.DELETE(request({ orderId }))).status).toBe(200)
    expect((await orders.DELETE(request({ orderId }))).status).toBe(200)
    expect(await stock()).toBe(3)
    await expect(initiate("one", orderId)).rejects.toThrow(/payable/)
    const next = await reserve("one", await input("one", true))
    expect(next.id).not.toBe(orderId)
    expect(await stock()).toBe(2)
  })

  it("guards admin changes and prevents stale stock adjustments", async () => {
    admin.mockRejectedValueOnce(Object.assign(new Error("Forbidden"), { status: 403 }))
    const change = { action: "adjust", variantId: direct.variantId, previous: 3, change: -1 }
    expect((await manage(request(change))).status).toBe(403)
    expect((await manage(request(change))).status).toBe(200)
    expect((await manage(request(change))).status).toBe(409)
    expect(await stock()).toBe(2)
    expect(operation.safeParse({ action: "dispatch", orderId: "test", tracking: " " }).success).toBe(false)
  })
})
