import Link from "next/link"
import { POINT_ACTIONS } from "@/lib/plant-progress"

export function LeaderBoardSection() {
  return <section className="mx-auto grid max-w-6xl gap-7 px-5 pb-16 md:grid-cols-2">
    <div>
      <h2 className="text-3xl font-bold">Green Points</h2>
      <p className="my-4 max-w-sm text-white/70">Record a growth milestone or add a private journal entry to earn points.</p>
      <Link href="/dashboard/leaderboard" className="text-emerald-300">See the grower leaderboard →</Link>
    </div>
    <dl className="divide-y divide-white/10">
      {POINT_ACTIONS.map(item => <div className="flex justify-between py-3" key={item.action}>
        <dt>{item.action}</dt><dd className="font-semibold text-emerald-300">{item.pts} pts</dd>
      </div>)}
    </dl>
  </section>
}
