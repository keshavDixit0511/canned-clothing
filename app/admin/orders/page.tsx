import Link from "next/link"
import { redirect } from "next/navigation"
import { requireAdminPage } from "@/server/auth/admin"
import { prisma } from "@/server/db/prisma"
import { WAITLIST_ONLY } from "@/lib/commerce"
import { Operation } from "@/components/admin/Operation"
import { CartSummary } from "@/components/cart/CartSummary"

type Props = { searchParams: Promise<{ page?: string, view?: string }> }

export default async function Queue({ searchParams }: Props) {
  await requireAdminPage()
  if (WAITLIST_ONLY) redirect("/admin")
  const params = await searchParams
  const page = Math.max(1, Math.min(100000, Math.floor(Number(params.page)) || 1))
  const all = params.view === "all"
  const orders = await prisma.order.findMany({
    where: { requestKey: { not: null }, ...(!all && {
      OR: [{ status: "PAID" }, { status: "SHIPPED" }, { reviewReason: { not: null } }],
    }) },
    include: { items: true, payment: true, user: { select: { email: true } } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 21, skip: (page - 1) * 20,
  })
  const prefix = "/admin/orders?view=" + (all ? "all" : "queue") + "&page="
  return <div className="space-y-6">
    <h1 className="text-3xl font-bold">Test order fulfilment</h1>
    <nav className="flex gap-5 text-emerald-300">
      <Link href="/admin/orders">To fulfil or review</Link>
      <Link href="/admin/orders?view=all">All test orders</Link>
    </nav>
    {!orders.length && <p>No orders in this view.</p>}
    {orders.slice(0, 20).map(order => {
      const orderId = order.id
      return <article key={orderId} className="shop-panel space-y-4">
        <h2 className="font-bold">{order.refundedAt ? "REFUNDED" : order.packedAt && order.status === "PAID" ? "PACKED" : order.status} · #{orderId}</h2>
        <p>{order.user.email} · {order.shippingName} · {order.shippingPhone}</p>
        <p className="whitespace-pre-line">{order.shippingAddr}, {order.shippingCity}, {order.shippingState} {order.shippingZip}, {order.shippingCountry}</p>
        {order.items.map(item => <p key={item.id}>{item.quantity} × {item.productName} · {item.sku} · {item.size} · {item.colour}</p>)}
        <CartSummary amounts={{ subtotalPaise: order.subtotalPaise!, taxPaise: order.taxPaise!,
          shippingPaise: order.shippingPaise!, totalPaise: order.totalPaise! }} />
        <p>{order.payment?.providerOrderId} {order.payment?.providerPaymentId}</p>
        {order.tracking && <p>Tracking · {order.tracking}</p>}
        {order.reviewReason && <p role="alert">{order.reviewReason}</p>}
        {order.payment?.providerOrderId && <Operation data={{ action: "check", orderId }} label="Recheck Razorpay" />}
        {!order.reviewReason && order.status === "PAID" && (order.packedAt
          ? <Operation key="ship" data={{ action: "dispatch", orderId }} label="Mark dispatched">
              <label>Carrier and tracking number<input name="tracking" minLength={3} required maxLength={150} /></label>
            </Operation>
          : <Operation key="pack" data={{ action: "pack", orderId }} label="Mark packed" />)}
        {!order.reviewReason && order.status === "SHIPPED" && <Operation data={{ action: "deliver", orderId }} label="Mark delivered" />}
        {order.refundedAt && !order.releasedAt && <Operation data={{ action: "restock", orderId }} label="Return inspected · Restock all items" />}
      </article>
    })}
    <nav className="flex gap-4">
      {page > 1 && <Link href={prefix + (page - 1)}>← Previous</Link>}
      {orders.length > 20 && <Link href={prefix + (page + 1)}>Next →</Link>}
    </nav>
  </div>
}
