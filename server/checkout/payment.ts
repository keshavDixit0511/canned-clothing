import { prisma } from "@/server/db/prisma"
import { gateway, testKeys, verifySignature } from "@/services/payment/razorpay"
import type { VerifyPaymentInput } from "@/lib/validators"
import { atomic, CheckoutError } from "./common"
import { expireReservations, release, restoreStock } from "./orders"

async function ownedPayment(userId: string, orderId: string) {
  const payment = await prisma.payment.findFirst({
    where: { orderId, provider: "RAZORPAY", order: { userId, requestKey: { not: null } } }, include: { order: true },
  })
  if (!payment) throw new CheckoutError("Payment not found", 404)
  return payment
}

export async function initiate(userId: string, orderId: string) {
  await expireReservations()
  const { key } = testKeys()
  const payment = await ownedPayment(userId, orderId)
  const { order, amountPaise: amount } = payment
  if (!amount || order.totalPaise !== amount || payment.currency !== "INR" ||
      order.status !== "PENDING" || !order.expiresAt || order.expiresAt <= new Date() || order.reviewReason) {
    throw new CheckoutError("Order is no longer payable.")
  }
  if (!payment.providerOrderId) {
    const created = await gateway().orders.create({ amount, currency: "INR", receipt: order.id })
    if (!created.id || Number(created.amount) !== amount || created.currency !== "INR") {
      throw new CheckoutError("Unexpected gateway order.", 502)
    }
    // Concurrent retries can only publish the first stored provider order.
    await prisma.payment.updateMany({
      where: { id: payment.id, providerOrderId: null, order: { status: "PENDING", expiresAt: { gt: new Date() } } },
      data: { providerOrderId: created.id },
    })
  }
  const current = await ownedPayment(userId, orderId)
  if (!current.providerOrderId || current.order.status !== "PENDING" || current.order.reviewReason ||
      !current.order.expiresAt || current.order.expiresAt <= new Date()) throw new CheckoutError("Order changed.")
  return { key, amount, currency: "INR", orderId, rzpOrderId: current.providerOrderId }
}

export async function verifyCallback(userId: string, input: VerifyPaymentInput) {
  const payment = await ownedPayment(userId, input.orderId)
  if (!payment.providerOrderId || input.rzpOrderId !== payment.providerOrderId) {
    throw new CheckoutError("Payment does not match this order.", 400)
  }
  verifySignature(payment.providerOrderId + "|" + input.rzpPaymentId, input.rzpSignature, testKeys().secret)
  return reconcilePayment(input.rzpPaymentId, payment.providerOrderId)
}

// Both webhooks and checkout callbacks use a fresh provider read. Never
// advance fulfilment based on a browser payload or stale event status.
export async function reconcilePayment(paymentId: string, expectedOrderId?: string) {
  const remote = await gateway().payments.fetch(paymentId)
  if (remote.id !== paymentId || !remote.order_id || (expectedOrderId && remote.order_id !== expectedOrderId)) {
    throw new CheckoutError("Provider reference mismatch", 400)
  }
  return atomic(async tx => {
    const payment = await tx.payment.findUnique({
      where: { providerOrderId: remote.order_id }, include: { order: { include: { items: true } } },
    })
    if (!payment) {
      if (expectedOrderId) throw new CheckoutError("Payment not found", 404)
      return "ignored"
    }
    const { order } = payment
    const id = order.id
    if (payment.provider !== "RAZORPAY" || remote.currency !== "INR" || payment.currency !== "INR" ||
        payment.amountPaise !== Number(remote.amount) || payment.amountPaise !== order.totalPaise) {
      throw new CheckoutError("Payment amount or currency mismatch", 400)
    }
    if (remote.status === "failed") {
      if (payment.providerPaymentId) return "ignored"
      if (!payment.providerPaymentId && order.status === "PENDING" && await release(tx, id)) {
        await tx.payment.update({ where: { orderId: id }, data: { status: "FAILED" } })
      }
      return "failed"
    }
    if (payment.providerPaymentId && payment.providerPaymentId !== paymentId) {
      throw new CheckoutError("A different payment is already linked.")
    }
    if (order.refundedAt) return "refunded"
    if (remote.status === "refunded" || remote.amount_refunded) {
      const full = remote.status === "refunded" && Number(remote.amount_refunded) === payment.amountPaise
      if (!full) {
        await tx.order.update({ where: { id }, data: { reviewReason: "Partial refund. Check Razorpay." } })
        return "review"
      }
      const dispatched = order.status === "SHIPPED" || order.status === "DELIVERED"
      const restock = !order.releasedAt && !dispatched
      const changed = await tx.order.updateMany({
        where: { id, refundedAt: null },
        data: {
          refundedAt: new Date(), activeBuyer: null, status: "CANCELLED",
          releasedAt: restock ? new Date() : undefined,
          reviewReason: dispatched ? "Inspect the return before restocking." : null,
        },
      })
      if (changed.count && restock) await restoreStock(tx, id)
      await tx.payment.update({ where: { orderId: id }, data: { providerPaymentId: paymentId, status: "REFUNDED" } })
      return "refunded"
    }
    if (!remote.captured || remote.status !== "captured") return "pending"
    if (payment.status === "SUCCESS") return order.reviewReason ? "review" : "paid"
    if (order.status !== "PENDING" || !order.expiresAt || order.expiresAt <= new Date() || order.reviewReason) {
      if (order.status === "PENDING") await release(tx, id)
      await tx.order.update({ where: { id }, data: { reviewReason: "Capture after cancellation or expiry. Check and refund." } })
      await tx.payment.update({ where: { orderId: id }, data: { providerPaymentId: paymentId, status: "SUCCESS" } })
      return "review"
    }
    const changed = await tx.order.updateMany({
      where: { id, status: "PENDING", releasedAt: null, activeBuyer: order.userId },
      data: { status: "PAID", activeBuyer: null },
    })
    if (!changed.count) throw new CheckoutError("Order changed during verification.")
    await tx.payment.update({ where: { orderId: id }, data: { status: "SUCCESS", providerPaymentId: paymentId } })
    for (const item of order.items) {
      if (item.sourceLineId && item.sourceRevision !== null) {
        await tx.cartItem.deleteMany({
          where: { id: item.sourceLineId, revision: item.sourceRevision, cart: { userId: order.userId } },
        })
      }
    }
    return "paid"
  })
}

export async function checkOrder(orderId: string, userId?: string) {
  const payment = await prisma.payment.findFirst({
    where: { orderId, provider: "RAZORPAY", order: { userId, requestKey: { not: null } } },
  })
  if (!payment?.providerOrderId) throw new CheckoutError("No gateway order yet.", 404)
  if (payment.providerPaymentId) return reconcilePayment(payment.providerPaymentId, payment.providerOrderId)
  const { items } = await gateway().orders.fetchPayments(payment.providerOrderId)
  const captured = items.find(item => item.status === "captured" || item.status === "refunded")
  if (captured) return reconcilePayment(captured.id, payment.providerOrderId)
  if (items.length && items.every(item => item.status === "failed")) {
    return reconcilePayment(items[0].id, payment.providerOrderId)
  }
  return "pending"
}
