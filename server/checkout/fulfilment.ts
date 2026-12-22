import { z } from "zod"
import { atomic, CheckoutError } from "./common"
import { restoreStock } from "./orders"
import { checkOrder } from "./payment"

const id = z.string().min(1).max(128)
const label = z.string().trim().min(1).max(64)
export const operation = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create"), productId: id, sku: label.toUpperCase(), size: label,
    colour: label, measurements: z.string().trim().min(3).max(400), stock: z.coerce.number().int().min(0).max(100000) }),
  z.object({ action: z.literal("adjust"), variantId: id, previous: z.coerce.number().int().min(0),
    change: z.coerce.number().int().min(-100000).max(100000).refine(v => v !== 0, "Enter a non-zero adjustment") }),
  z.object({ action: z.literal("dispatch"), orderId: id, tracking: z.string().trim().min(3).max(150) }),
  z.object({ action: z.enum(["pack", "deliver", "restock", "check"]), orderId: id }),
])

export async function fulfil(input: z.infer<typeof operation>) {
  if (input.action === "check") return checkOrder(input.orderId)
  return atomic(async tx => {
    switch (input.action) {
      case "create":
        await tx.productVariant.create({ data: {
          productId: input.productId, sku: input.sku, size: input.size, colour: input.colour,
          measurements: input.measurements, stock: input.stock,
        } })
        return "created"
      case "adjust": {
        const result = await tx.productVariant.updateMany({
          where: { id: input.variantId, stock: { equals: input.previous, gte: -input.change } },
          data: { stock: { increment: input.change } },
        })
        if (!result.count) throw new CheckoutError("Stock changed or would go below zero. Refresh first.")
        return "updated"
      }
      case "restock": {
        const result = await tx.order.updateMany({
          where: { id: input.orderId, status: "CANCELLED", refundedAt: { not: null }, releasedAt: null, tracking: { not: null } },
          data: { releasedAt: new Date(), reviewReason: null },
        })
        if (!result.count) throw new CheckoutError("Return already restocked or ineligible.")
        await restoreStock(tx, input.orderId)
        return "restocked"
      }
      default: {
        const { action } = input
        const updated = await tx.order.updateMany({
          where: {
            id: input.orderId, requestKey: { not: null }, releasedAt: null, reviewReason: null, refundedAt: null,
            status: action === "deliver" ? "SHIPPED" : "PAID",
            packedAt: action === "pack" ? null : { not: null },
            payment: { status: "SUCCESS", providerPaymentId: { not: null } },
          },
          data: action === "pack" ? { packedAt: new Date() }
            : input.action === "dispatch" ? { status: "SHIPPED", tracking: input.tracking } : { status: "DELIVERED" },
        })
        if (!updated.count) throw new CheckoutError("Order is not eligible. Refresh the queue.")
        return "updated"
      }
    }
  })
}
