"use client"

import Link from "next/link"
import { useCallback, useEffect, useState, type FormEvent } from "react"
import { shopRequest } from "@/lib/shop-request"
import type { Reminder } from "@/types/plant"

export function Reminders({ plantId, dueOnly = false }: { plantId?: string, dueOnly?: boolean }) {
  const [rows, setRows] = useState<Reminder[]>([])
  const [now, setNow] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [zone, setZone] = useState("")
  const load = useCallback(async () => {
    const { data } = await shopRequest<{ data: Reminder[] }>("/api/plant/reminder", "GET")
    setRows(data.filter(item => !plantId || item.plantId === plantId))
    setNow(Date.now())
    setZone(Intl.DateTimeFormat().resolvedOptions().timeZone)
    setError("")
  }, [plantId])
  useEffect(() => {
    const refresh = () => { void load().catch(e => setError(e.message)) }
    refresh()
    window.addEventListener("focus", refresh)
    const timer = window.setInterval(() => setNow(Date.now()), 15000)
    return () => { window.removeEventListener("focus", refresh); window.clearInterval(timer) }
  }, [load])

  async function edit(id?: string, time?: string) {
    setBusy(true)
    try {
      await shopRequest("/api/plant/reminder" + (id ? "?id=" + encodeURIComponent(id) : ""),
        id ? "DELETE" : "POST", id ? undefined : { plantId, time })
      await load()
      return true
    } catch (e) { setError((e as Error).message); return false }
    finally { setBusy(false) }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const when = String(new FormData(form).get("when"))
    const target = new Date(when)
    const parts = when.split(/[-T:]/).map(Number)
    if (target.getHours() !== parts[3] || target.getMinutes() !== parts[4]) {
      return setError("Choose a valid local time outside the clock change.")
    }
    if (!(target.getTime() > Date.now())) return setError("Choose a future date and time.")
    if (await edit(undefined, target.toISOString())) form.reset()
  }

  const due = rows.filter(row => new Date(row.time).getTime() <= now)
  if (dueOnly && !due.length) return null
  return <section className="shop-panel space-y-4">
    <h2 className="text-xl font-semibold">Watering reminders</h2>
    <p className="text-sm text-white/70">In-app only. Check this garden or My Plants for reminders. {zone && "Times shown in " + zone + "."}</p>
    <div role="status" aria-live="polite" className="text-emerald-300">
      {due.length ? due.length + " due · Check the soil before watering." : now > 0 && !rows.length ? "No reminders set." : ""}
    </div>
    {(dueOnly ? due : rows).map(row => {
      const ready = new Date(row.time).getTime() <= now
      return <div key={row.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-sm">
        <div>
          {!plantId && row.plant && <Link className="text-emerald-300 underline" href={"/scan/" + encodeURIComponent(row.plant.qrCode)}>{row.plant.seedType} · Open garden</Link>}
          <p>{ready ? "Due" : "Upcoming"} · {new Date(row.time).toLocaleString()}</p>
        </div>
        <button className="shop-button" disabled={busy} onClick={() => edit(row.id)}>{ready ? "Done" : "Cancel"}</button>
      </div>
    })}
    {plantId && <form className="space-y-3" onSubmit={submit}>
      <label className="block text-sm">Remind me on<input className="[color-scheme:dark]" name="when" type="datetime-local" required /></label>
      <button className="shop-button" disabled={busy}>Set reminder</button>
    </form>}
    {error && <p role="alert">{error}</p>}
  </section>
}
