"use client"

import { useRouter } from "next/navigation"

import { usePathname } from "next/navigation"
import Link from "next/link"
import { useState } from "react"
import { useAuth } from "@clerk/nextjs"
import { shopRequest } from "@/lib/shop-request"
import type { ProductVariant } from "@prisma/client"

export function BuyOptions({ variants }: { variants: ProductVariant[] }) {
  const path = usePathname()
  const { isSignedIn, isLoaded } = useAuth()
  const [id, choose] = useState(variants.find(v => v.stock > 0)?.id)
  const [quantity, setQuantity] = useState(1)
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const selected = variants.find(v => v.id === id)

  async function add() {
    setBusy(true)
    try {
      await shopRequest("/api/cart", "POST", { variantId: id, quantity })
      router.push("/cart")
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }
  return <div className="shop-panel space-y-5">
    <fieldset disabled={busy}>
      <legend className="mb-3 font-semibold">Size and colour</legend>
      <div className="flex flex-wrap gap-2">
        {variants.map(v => <button type="button" className="shop-button" key={v.id}
          disabled={!v.stock} aria-pressed={id === v.id}
          onClick={() => { choose(v.id); setQuantity(1); setError("") }}>
          {v.size} · {v.colour}{!v.stock && " · Sold out"}
        </button>)}
      </div>
    </fieldset>
    <details>
      <summary className="cursor-pointer text-emerald-300">Size chart</summary>
      {variants.map(v => <p key={v.id} className="mt-3 text-sm">{v.size} · {v.colour} — {v.measurements}</p>)}
    </details>
    {selected && <>
      <p className="text-sm text-white/70">{selected.sku} · {selected.stock} available · {selected.measurements}</p>
      <label>Quantity
        <select className="ml-3 rounded-lg bg-zinc-900 p-2" value={quantity} disabled={busy}
          onChange={e => setQuantity(Number(e.target.value))}>
          {Array.from({ length: Math.min(10, selected.stock) }, (_, i) => <option key={i}>{i + 1}</option>)}
        </select>
      </label>
      <div className="flex flex-wrap gap-3">
        {isLoaded && !isSignedIn
          ? <Link href={"/login?redirect=" + encodeURIComponent(path)} className="shop-button">Sign in to add to cart</Link>
          : <button className="shop-button" disabled={busy || !isLoaded} onClick={add}>{busy ? "Adding…" : "Add to cart"}</button>}
        {!busy && <Link className="shop-button primary" href={"/checkout?variantId=" + encodeURIComponent(selected.id) + "&quantity=" + quantity}>Buy now</Link>}
      </div>
    </>}
    {error && <p role="alert">{error}</p>}
  </div>
}
