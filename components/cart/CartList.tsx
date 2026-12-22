"use client"

import Link from "next/link"
import { useState } from "react"
import { rupees, type Basket, type BasketLine } from "@/lib/checkout"
import { refreshCount } from "@/hooks/useCart"
import { shopRequest } from "@/lib/shop-request"
import { CartSummary } from "./CartSummary"

export function CartList({ initial, readOnly = false }: { initial: Basket, readOnly?: boolean }) {
  const [basket, setBasket] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  async function edit({ id, revision }: BasketLine, quantity?: number) {
    setBusy(true)
    setError("")
    try {
      setBasket(await shopRequest<Basket>("/api/cart", quantity ? "PATCH" : "DELETE", { id, revision, quantity }))
      refreshCount()
    } catch (e) { setError((e as Error).message) }
    finally { setBusy(false) }
  }
  return <section className="shop-panel space-y-6">
    {!basket.items.length && <p>Your cart is empty.</p>}
    {basket.items.map(item => <div key={item.variantId || item.id} className="space-y-2">
      <div className="flex flex-wrap justify-between gap-3 font-semibold">
        <Link href={"/products/" + item.slug}>{item.name}</Link>
        <span>{rupees(item.unitPaise * item.quantity)}</span>
      </div>
      <p className="text-sm text-white/70">{item.size} · {item.colour} · {item.sku} · {item.quantity} × {rupees(item.unitPaise)}</p>
      {!item.available && <p className="text-amber-200">Unavailable in this quantity. Please update or remove.</p>}
      {!readOnly && <div className="flex items-center gap-3">
        <button className="shop-button" aria-label={"Decrease " + item.sku} disabled={busy || item.quantity <= 1 || !item.stock}
          onClick={() => edit(item, Math.min(item.quantity - 1, item.stock, 10))}>−</button>
        {item.quantity}
        <button className="shop-button" aria-label={"Increase " + item.sku} disabled={busy || item.quantity >= Math.min(item.stock, 10)}
          onClick={() => edit(item, item.quantity + 1)}>+</button>
        <button className="ml-auto text-sm underline" disabled={busy} onClick={() => edit(item)}>Remove</button>
      </div>}
    </div>)}
    {basket.items.length > 0 && <CartSummary amounts={basket} />}
    {error && <p role="alert">{error} <button className="underline" onClick={() => window.location.reload()}>Reload</button></p>}
    {!readOnly && <div className="flex flex-wrap gap-3">
      <Link className="shop-button" href="/products">Continue shopping</Link>
      {!busy && !!basket.items.length && basket.items.every(item => item.available) &&
        <a className="shop-button primary" href="/checkout">Checkout</a>}
    </div>}
  </section>
}
