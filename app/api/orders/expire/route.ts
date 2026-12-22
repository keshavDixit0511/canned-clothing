import { checkoutRoute } from "@/server/checkout/common"
import { expireReservations } from "@/server/checkout/orders"

export function POST(req: Request) {
  return checkoutRoute(async () => {
    const secret = process.env.ORDER_EXPIRY_SECRET
    if (!secret || req.headers.get("authorization") !== "Bearer " + secret) return new Response(null, { status: 403 })
    return Response.json({ released: await expireReservations() })
  })
}
