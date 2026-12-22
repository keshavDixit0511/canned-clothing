"use client"

import { useRouter } from "next/navigation"

import { useRef, useState, type FormEvent } from "react"
import type { Selection } from "@/lib/checkout"
import { shopRequest } from "@/lib/shop-request"
import { shippingAddressSchema } from "@/lib/validators"

type Props = { defaults: Record<string, string>, quoteHash: string, direct?: Selection }

export function AddressForm({ defaults, quoteHash, direct }: Props) {
  const requestId = useRef("")
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const address = shippingAddressSchema.safeParse({ ...Object.fromEntries(new FormData(event.currentTarget)), shippingCountry: "India" })
    if (!address.success) {
      setError(address.error.issues[0].message)
      return
    }
    setBusy(true)
    setError("")
    try {
      requestId.current ||= crypto.randomUUID()
      const order = await shopRequest<{ id: string }>("/api/orders", "POST", {
        ...address.data, quoteHash, direct, requestId: requestId.current,
      })
      router.push("/orders#" + order.id)
    } catch (e) {
      setBusy(false)
      setError((e as Error).message)
    }
  }
  return <form className="shop-panel" onSubmit={submit}>
    <fieldset className="grid gap-4 text-sm" disabled={busy}>
      <legend className="mb-4 text-xl font-semibold">Delivery details</legend>
      <label>Full name<input name="shippingName" autoComplete="name" required minLength={2} maxLength={100} defaultValue={defaults.shippingName} /></label>
      <label>Mobile number<input type="tel" name="shippingPhone" autoComplete="tel" required maxLength={24} placeholder="+91" /></label>
      <label>House, street and locality<textarea name="shippingAddr" autoComplete="street-address" required minLength={5} maxLength={400} defaultValue={defaults.shippingAddr} /></label>
      <label>City<input name="shippingCity" autoComplete="address-level2" required minLength={2} maxLength={100} defaultValue={defaults.shippingCity} /></label>
      <label>State or union territory<input name="shippingState" autoComplete="address-level1" required minLength={2} maxLength={100} defaultValue={defaults.shippingState} /></label>
      <label>PIN code<input name="shippingZip" autoComplete="postal-code" inputMode="numeric" required pattern="[1-9][0-9]{5}" defaultValue={defaults.shippingZip} /></label>
      <p>We’ll hold your items for 15 minutes. Complete payment in My orders.</p>
      <button className="shop-button primary">{busy ? "Reserving…" : "Reserve and continue to payment"}</button>
      {error && <p role="alert">{error} <a href="/orders" className="underline">Check My orders</a></p>}
    </fieldset>
  </form>
}
