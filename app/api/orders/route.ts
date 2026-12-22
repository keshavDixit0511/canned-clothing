import { z } from "zod"
import { requireSession, isAuthError } from "@/lib/auth"
import { createOrderSchema } from "@/lib/validators"
import { checkoutRoute } from "@/server/checkout/common"
import { history } from "@/server/checkout/history"
import { reserve, cancelPending } from "@/server/checkout/orders"
import { testKeys } from "@/services/payment/razorpay"

export async function GET(req: Request) {
  try {
    const { userId } = await requireSession(req)
    return Response.json(await history(userId), { headers: { "Cache-Control": "private, no-store" } })
  } catch (error) {
    if (isAuthError(error)) return Response.json({ error: error.message }, { status: error.status })
    return Response.json({ error: "Unable to load orders" }, { status: 503 })
  }
}

export function POST(req: Request) {
  return checkoutRoute(async () => {
    const { userId } = await requireSession(req)
    testKeys()
    const input = createOrderSchema.parse(await req.json())
    return Response.json(await reserve(userId, input), { status: 201 })
  })
}

export function DELETE(req: Request) {
  return checkoutRoute(async () => {
    const { userId } = await requireSession(req)
    const { orderId } = z.object({ orderId: z.string().min(1) }).parse(await req.json())
    await cancelPending(userId, orderId)
    return Response.json({ message: "Cancelled" })
  })
}
