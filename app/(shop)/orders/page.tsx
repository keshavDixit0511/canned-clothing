import Link from "next/link"
import { redirect } from "next/navigation"
import { getSession } from "@/lib/auth"
import { WAITLIST_ONLY } from "@/lib/commerce"
import { SUPPORT_EMAIL } from "@/lib/constants"
import { getOrderStatusMeta } from "@/lib/order-status"
import { rupees } from "@/lib/checkout"
import { history } from "@/server/checkout/history"
import { CartSummary } from "@/components/cart/CartSummary"
import { PaymentControls } from "@/components/checkout/PaymentControls"

export const dynamic = "force-dynamic"

export default async function OrdersPage() {
  const session = await getSession()
  if (!session) redirect("/login?redirect=/orders")
  const orders = await history(session.userId)
  return <div className="shop-page max-w-3xl">
    <h1>My orders</h1>
    {!orders.length && <p>You have no orders yet.</p>}
    {orders.map(order => {
      const test = !WAITLIST_ONLY && order.totalPaise != null
      const pending = test && order.status === "PENDING" && !!order.expiresAt
      const expired = pending && order.expiresAt! <= new Date()
      const status = order.refundedAt ? "Refunded" : order.reviewReason ? "Payment under review"
        : expired ? "Reservation expired" : pending ? "Awaiting payment"
        : order.packedAt && order.status === "PAID" ? "Packed" : getOrderStatusMeta(order.status).label
      return <article id={order.id} key={order.id} className="shop-panel scroll-mt-24 space-y-5">
        <div className="flex flex-wrap justify-between gap-2">
          <h2 className="font-semibold text-emerald-300">{status}</h2>
          <span>{order.createdAt.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}</span>
        </div>
        <p className="text-sm text-white/70">{test && "Test · "}Order #{order.id}</p>
        {order.items.map(item => <div className="flex justify-between gap-3" key={item.id}>
          <div>
            <Link href={"/products/" + item.product.slug}>{item.productName ?? item.product.name}</Link>
            {item.sku && <p className="text-sm text-white/70">{item.sku} · {item.size} · {item.colour}</p>}
          </div>
          <p>{item.quantity} × {rupees(item.unitPaise ?? Math.round(item.price * 100))}</p>
        </div>)}
        {test ? <CartSummary amounts={{
          subtotalPaise: order.subtotalPaise!, taxPaise: order.taxPaise!, shippingPaise: order.shippingPaise!, totalPaise: order.totalPaise!,
        }} /> : <p>Total {rupees(Math.round(order.totalAmount * 100))}</p>}
        <p className="whitespace-pre-line text-sm text-white/75">
          {order.shippingName} · {order.shippingAddr}, {order.shippingCity}, {order.shippingState} {order.shippingZip}, {order.shippingCountry}
        </p>
        {order.tracking && <p>Tracking · {order.tracking}</p>}
        {pending && !expired && <p>Reserved until {order.expiresAt!.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST</p>}
        {test && !order.refundedAt && <PaymentControls orderId={order.id}
          payable={pending && !expired && !order.reviewReason} canCheck={!!order.payment?.providerOrderId} />}
        {SUPPORT_EMAIL && <a className="text-sm underline" href={"mailto:" + SUPPORT_EMAIL + "?subject=Order%20" + order.id}>Contact support</a>}
      </article>
    })}
    <Link href="/products" className="text-emerald-300">Browse collection →</Link>
  </div>
}
