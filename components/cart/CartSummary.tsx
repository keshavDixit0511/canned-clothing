import { rupees, type Totals } from "@/lib/checkout"

export function CartSummary({ amounts }: { amounts: Totals }) {
  return <dl className="space-y-3 border-t border-white/15 pt-5 text-sm">
    <div className="flex justify-between"><dt>Subtotal</dt><dd>{rupees(amounts.subtotalPaise)}</dd></div>
    <div className="flex justify-between"><dt>Tax (18%)</dt><dd>{rupees(amounts.taxPaise)}</dd></div>
    <div className="flex justify-between"><dt>Delivery</dt><dd>{amounts.shippingPaise ? rupees(amounts.shippingPaise) : "Free"}</dd></div>
    <div className="flex justify-between text-lg font-bold"><dt>Total</dt><dd>{rupees(amounts.totalPaise)}</dd></div>
  </dl>
}
