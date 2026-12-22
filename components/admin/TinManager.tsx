"use client"

import { useRouter } from "next/navigation"

import { type FormEvent, useState } from "react"
import { QRCodeSVG } from "qrcode.react"
import { shopRequest } from "@/lib/shop-request"

type Label = { name: string, serial: string, seedType: string, code: string | null, status: string }

export function TinManager({ tins, products, origin, serial }: {
  tins: Label[], products: { name: string, seedType: string, id: string }[], origin: string, serial: string
}) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  async function change(data: Record<string, string>) {
    if (data.action !== "issue" && !window.confirm("Invalidate the current QR label for " + data.serial + "?")) return
    setBusy(true)
    setError("")
    try {
      await shopRequest("/api/admin/tins", "POST", data)
      router.push("/admin/tins?serial=" + encodeURIComponent(data.serial))
      router.refresh()
      setBusy(false)
    } catch (e) { setError((e as Error).message); setBusy(false) }
  }
  function issue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    void change({ action: "issue", productId: String(form.get("productId")), serial: String(form.get("serial")) })
  }
  return <>
    <form className="shop-panel grid gap-4 md:grid-cols-3 items-end" onSubmit={issue}>
      <label>Physical serial<input name="serial" required placeholder="TIN-001" minLength={3} maxLength={64} /></label>
      <label>Product and seed
        <select name="productId" className="block w-full rounded-xl bg-zinc-900 p-3 mt-1" required>
          <option value="">Choose product</option>
          {products.map(p => <option key={p.id} value={p.id}>{p.name} · {p.seedType}</option>)}
        </select>
      </label>
      <button disabled={busy} className="shop-button primary">Issue label</button>
    </form>
    <form action="/admin/tins" className="flex gap-2 flex-wrap">
      <input className="rounded-xl border border-white/20 p-3" name="serial" placeholder="Find serial" aria-label="Find serial" defaultValue={serial} />
      <button className="shop-button">Search</button>
      <a className="shop-button" href="/admin/tins">Show all</a>
    </form>
    {error && <p role="alert" className="text-amber-200">{error}</p>}
    {!tins.length && <p>No labels found.</p>}
    <div className="grid gap-5 lg:grid-cols-2">
      {tins.map(tin => <article key={tin.serial} className="shop-panel space-y-4">
        <p className="font-bold">{tin.serial} · {tin.status}</p>
        <p>{tin.name} · {tin.seedType}</p>
        {tin.code && <>
          <div className="tin-label bg-white text-black rounded-xl text-center p-3">
            <QRCodeSVG className="mx-auto max-w-full h-auto" size={212} marginSize={4} level="M"
              value={origin + "/scan/" + tin.code} title={"Claim " + tin.serial} />
            <p className="font-bold">ESTHETIQUE · {tin.serial}</p>
            <p>{tin.seedType} · Scan to register</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button className="shop-button" disabled={busy} onClick={event => {
              const label = event.currentTarget.closest("article")!.querySelector(".tin-label")!
              label.classList.add("print-tin")
              try { window.print() } finally { label.classList.remove("print-tin") }
            }}>Print label</button>
            {["replace", "revoke"].map(action => <button className="shop-button capitalize" key={action} disabled={busy}
              onClick={() => change({ action, code: tin.code!, serial: tin.serial })}>{action}</button>)}
          </div>
        </>}
      </article>)}
    </div>
  </>
}
