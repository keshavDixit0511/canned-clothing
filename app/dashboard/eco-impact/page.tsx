import Link from "next/link"
import { requireSession } from "@/lib/auth"
import { personalImpact } from "@/server/impact"
import { EcoCounterSection } from "@/components/home/EcoCounterSection"

export const dynamic = "force-dynamic"

export default async function ImpactPage() {
  const { userId } = await requireSession()
  const data = await personalImpact(userId)
  return <div className="mx-auto max-w-6xl pb-16">
    <section className="px-5 pt-12">
      <p className="text-xs font-bold uppercase tracking-[.24em] text-emerald-300">My impact</p>
      <h1 className="mt-3 text-4xl font-bold">Your garden</h1>
      <dl className="my-6 grid gap-4 sm:grid-cols-2 md:grid-cols-4">
        {[["Registered tins", data.registered], ["Marked mature", data.mature], ["Green Points", data.points],
          ["Shipped or delivered orders", data.orders]].map(([label, value]) =>
          <div className="shop-panel flex flex-col-reverse" key={label}>
            <dt className="mt-2 text-sm text-white/70">{label}</dt>
            <dd className="text-3xl font-bold">{value.toLocaleString("en-IN")}</dd>
          </div>)}
      </dl>
      <p className="mb-5 text-white/70">Your totals include earlier registrations. Plant stages reflect your own updates.</p>
      <div className="flex flex-wrap gap-3">
        <Link href="/dashboard/plants" className="shop-button primary">Open my plants</Link>
        <Link href="/dashboard/leaderboard" className="shop-button">View points and rank</Link>
      </div>
    </section>
    <EcoCounterSection />
  </div>
}
