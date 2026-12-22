"use client"

import { type ReactNode, useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import { shopRequest } from "@/lib/shop-request"

export function Operation({ data, label, children }: {
  data: Record<string, string | number>, label: string, children?: ReactNode
}) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState("")
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    setBusy(true)
    try {
      const { result } = await shopRequest<{ result: string }>("/api/admin/fulfilment", "POST", {
        ...data, ...Object.fromEntries(new FormData(form)),
      })
      form.reset()
      setNote("Result · " + result)
      router.refresh()
    } catch (e) { setNote((e as Error).message) }
    finally { setBusy(false) }
  }
  return <form onSubmit={submit} className="space-y-2">
    {children}
    <button className="shop-button" disabled={busy}>{busy ? "Saving…" : label}</button>
    <p role="status" className="text-sm text-amber-200">{note}</p>
  </form>
}
