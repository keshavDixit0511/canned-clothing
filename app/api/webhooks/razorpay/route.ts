import { z } from "zod"
import { checkoutRoute } from "@/server/checkout/common"
import { reconcilePayment } from "@/server/checkout/payment"
import { testKeys, verifySignature } from "@/services/payment/razorpay"

export function POST(req: Request) {
  return checkoutRoute(async () => {
    const raw = await req.text()
    verifySignature(raw, req.headers.get("x-razorpay-signature"), testKeys().webhook)
    const { event, payload } = JSON.parse(raw)
    if (["payment.captured", "order.paid", "payment.failed", "refund.processed"].includes(event)) {
      const id = event === "refund.processed" ? payload?.refund?.entity?.payment_id : payload?.payment?.entity?.id
      await reconcilePayment(z.string().regex(/^pay_[a-zA-Z0-9]+$/).parse(id))
    }
    return new Response(null, { status: 204 })
  })
}
