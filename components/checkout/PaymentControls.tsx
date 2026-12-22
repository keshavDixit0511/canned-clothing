"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { shopRequest } from "@/lib/shop-request"
import { APP_NAME } from "@/lib/constants"
import { refreshCount } from "@/hooks/useCart"

type Success = { razorpay_order_id: string, razorpay_payment_id: string, razorpay_signature: string }
type Razorpay = new (options: Record<string, unknown>) => {
  open(): void
  on(event: "payment.failed", handler: () => void): void
  close(): void
}

async function loadCheckout() {
  const client = () => (window as Window & { Razorpay?: Razorpay }).Razorpay
  if (!client()) {
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement("script")
      const timer = setTimeout(fail, 15000)
      function fail() {
        clearTimeout(timer)
        script.remove()
        reject(new Error("Could not load Razorpay. Check your connection and try again."))
      }
      script.src = "https://checkout.razorpay.com/v1/checkout.js"
      script.onerror = fail
      script.onload = () => { clearTimeout(timer); resolve() }
      document.head.appendChild(script)
    })
  }
  const sdk = client()
  if (!sdk) throw new Error("Razorpay failed to load. Please try again.")
  return sdk
}

const messages: Record<string, string> = {
  paid: "Payment confirmed.", pending: "Awaiting confirmation. If you paid, check again before retrying.",
  failed: "Payment failed. Review your order before trying again.", review: "Payment under review.",
  refunded: "Refund confirmed.",
}

export function PaymentControls({ orderId, payable, canCheck }: { orderId: string, payable: boolean, canCheck: boolean }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState("")
  function finish(note: string) {
    setBusy(false)
    setMessage(note)
    refreshCount()
    router.refresh()
  }
  async function confirm(payment?: Success) {
    setBusy(true)
    try {
      const data = await shopRequest<{ result: string }>("/api/payment", payment ? "PATCH" : "PUT",
        payment ? { orderId, rzpOrderId: payment.razorpay_order_id, rzpPaymentId: payment.razorpay_payment_id,
          rzpSignature: payment.razorpay_signature } : { orderId })
      finish(messages[data.result] ?? "Check your order status.")
    } catch (e) { finish((e as Error).message) }
  }
  async function pay() {
    setBusy(true)
    setMessage("")
    try {
      const SDK = await loadCheckout()
      const { key, amount, currency, rzpOrderId } = await shopRequest<{
        key: string, amount: number, currency: string, rzpOrderId: string,
      }>("/api/payment", "POST", { orderId })
      let completed = false
      const popup = new SDK({
        key, amount, currency, order_id: rzpOrderId, name: APP_NAME, retry: { enabled: false },
        handler: (payload: Success) => { completed = true; void confirm(payload) },
        modal: { ondismiss: () => { if (!completed) finish("Checkout closed. Check payment status before retrying.") } },
      })
      popup.on("payment.failed", () => {
        completed = true
        popup.close()
        void confirm()
      })
      popup.open()
    } catch (e) { finish((e as Error).message) }
  }
  async function cancel() {
    if (!window.confirm("Cancel this unpaid order and release the items?")) return
    setBusy(true)
    try {
      await shopRequest("/api/orders", "DELETE", { orderId })
      finish("Order cancelled.")
    } catch (e) { finish((e as Error).message) }
  }
  return <div className="space-y-3">
    <div className="flex flex-wrap gap-3">
      {payable && <button disabled={busy} className="shop-button primary" onClick={pay}>Pay now · Test</button>}
      {canCheck && <button disabled={busy} className="shop-button" onClick={() => confirm()}>Check payment</button>}
      {payable && <button disabled={busy} className="shop-button" onClick={cancel}>Cancel order</button>}
    </div>
    <p role="status">{busy ? "Waiting for payment status…" : message}</p>
  </div>
}
