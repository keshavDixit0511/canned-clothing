import type { CreateOrderInput } from "@/lib/validators"
import { prisma } from "@/server/db/prisma"
import { publishedProducts } from "@/server/catalogue"
import { CheckoutError, atomic, type Tx } from "./common"
import { digest, quote } from "./basket"

const holdMs = 15 * 60 * 1000

export async function release(tx: Tx, id: string) {
  const changed = await tx.order.updateMany({
    where: { id, status: "PENDING", releasedAt: null, activeBuyer: { not: null } },
    data: { status: "CANCELLED", activeBuyer: null, releasedAt: new Date() },
  })
  if (!changed.count) return false
  await restoreStock(tx, id)
  return true
}

export async function restoreStock(tx: Tx, orderId: string) {
  const items = await tx.orderItem.findMany({ where: { orderId }, orderBy: { variantId: "asc" } })
  for (const item of items) {
    if (!item.variantId) throw new CheckoutError("Order requires manual inventory review.")
    await tx.productVariant.update({
      where: { id: item.variantId }, data: { stock: { increment: item.quantity } },
    })
  }
}

export async function expireReservations(now = new Date()) {
  const rows = await prisma.order.findMany({
    where: { status: "PENDING", activeBuyer: { not: null }, expiresAt: { lte: now } },
    select: { id: true }, orderBy: { expiresAt: "asc" }, take: 50,
  })
  let released = 0
  for (const { id } of rows) {
    if (await atomic(tx => release(tx, id))) released++
  }
  return released
}

export async function reserve(userId: string, input: CreateOrderInput) {
  const { requestId, quoteHash, direct, ...shipping } = input
  const requestKey = digest([userId, requestId])
  await expireReservations()
  return atomic(async tx => {
    const existing = await tx.order.findUnique({ where: { requestKey } })
    if (existing) {
      if (existing.quoteHash !== quoteHash || existing.userId !== userId ||
          Object.entries(shipping).some(([key, value]) => existing[key as keyof typeof shipping] !== value)) {
        throw new CheckoutError("This checkout request has already been used.")
      }
      return { id: existing.id, status: existing.status }
    }
    const pending = await tx.order.findUnique({ where: { activeBuyer: userId } })
    if (pending) throw new CheckoutError("Finish or cancel the pending payment in My orders first.")
    const basket = await quote(tx, userId, direct)
    if (!basket.items.length || basket.items.some(item => !item.available) || basket.quoteHash !== quoteHash) {
      throw new CheckoutError("Availability, quantity or price changed. Review your basket again.")
    }

    for (const item of [...basket.items].sort((a, b) => a.variantId.localeCompare(b.variantId))) {
      const stock = await tx.productVariant.updateMany({
        where: {
          id: item.variantId, productId: item.productId, stock: { gte: item.quantity },
          product: { ...publishedProducts(), availabilityStatus: "IN_STOCK" },
        },
        data: { stock: { decrement: item.quantity } },
      })
      if (stock.count !== 1) throw new CheckoutError("There is no longer enough stock.")
    }
    const { items, ...amounts } = basket
    return tx.order.create({
      data: {
        ...shipping, ...amounts, userId, requestKey, activeBuyer: userId,
        totalAmount: amounts.totalPaise / 100, expiresAt: new Date(Date.now() + holdMs),
        items: { create: items.map(item => ({
          productId: item.productId, variantId: item.variantId, productName: item.name,
          sku: item.sku, size: item.size, colour: item.colour, quantity: item.quantity,
          unitPaise: item.unitPaise, price: item.unitPaise / 100,
          sourceLineId: item.id || null, sourceRevision: direct ? null : item.revision,
        })) },
        payment: { create: {
          provider: "RAZORPAY", currency: "INR", status: "PENDING",
          amountPaise: amounts.totalPaise, amount: amounts.totalPaise / 100,
        } },
      },
      select: { id: true, status: true },
    })
  })
}

export async function cancelPending(userId: string, id: string) {
  return atomic(async tx => {
    const order = await tx.order.findFirst({ where: { id, userId, requestKey: { not: null } } })
    if (!order) throw new CheckoutError("Order not found", 404)
    if (order.status !== "CANCELLED" && !(await release(tx, id))) {
      throw new CheckoutError("Only unpaid orders can be cancelled here.")
    }
  })
}
