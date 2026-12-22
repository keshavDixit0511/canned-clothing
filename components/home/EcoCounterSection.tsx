import { communityImpact } from "@/server/impact"

export async function EcoCounterSection() {
  const data = await communityImpact().catch(() => null)
  if (!data) return null
  return <section className="mx-auto max-w-6xl px-5 py-12">
    <p className="text-xs font-bold uppercase tracking-[.24em] text-emerald-300">Community garden</p>
    <h2 className="mt-3 text-3xl font-bold tracking-tight">Our tins in growth</h2>
    <dl className="mt-6 grid gap-4 sm:grid-cols-3">
      {[["Registered tins", data.registered], ["Growers", data.growers], ["Marked mature", data.mature]].map(([label, value]) =>
        <div key={label} className="shop-panel flex flex-col-reverse">
          <dt className="mt-2 text-white/70">{label}</dt>
          <dd className="text-4xl font-semibold tabular-nums text-emerald-300">{value.toLocaleString("en-IN")}</dd>
        </div>)}
    </dl>
    <p className="mt-4 text-sm text-white/60">Counts include issued tins claimed by active accounts. Growers report their own plant stages.</p>
  </section>
}
