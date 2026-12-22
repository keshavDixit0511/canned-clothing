import { z } from "zod"
import { requireSession } from "@/lib/auth"
import { verifyPaymentSchema } from "@/lib/validators"
import { checkoutRoute } from "@/server/checkout/common"
import { checkOrder, initiate, verifyCallback } from "@/server/checkout/payment"

const reference = z.object({ orderId: z.string().min(1).max(128) })

export function POST(req: Request) {
  return checkoutRoute(async () => {
    const { userId } = await requireSession(req)
    const { orderId } = reference.parse(await req.json())
    return Response.json(await initiate(userId, orderId))
  })
}

export function PATCH(req: Request) {
  return checkoutRoute(async () => {
    const { userId } = await requireSession(req)
    const input = verifyPaymentSchema.parse(await req.json())
    return Response.json({ result: await verifyCallback(userId, input) })
  })
}

export function PUT(req: Request) {
  return checkoutRoute(async () => {
    const { userId } = await requireSession(req)
    const { orderId } = reference.parse(await req.json())
    return Response.json({ result: await checkOrder(orderId, userId) })
  })
}
