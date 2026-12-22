import { PackageOpen, Shirt, Sprout, ArrowUpRight } from "lucide-react"
import Link from "next/link"

const steps = [
  { title: "Unpack", icon: PackageOpen, copy: "Open your tin and take out the shirt. Keep the seed packet with the empty tin." },
  { title: "Wear", icon: Shirt, copy: "Wear your shirt on the trail, at work or at home. Follow its care label when it’s time to wash." },
  { title: "Plant", icon: Sprout, copy: "Reuse the tin as a planter. Check the seed packet for planting depth, light and watering instructions." },
]

export function LifeCycleSection() {
  return <section id="how-it-works" className="store-story" aria-labelledby="story-title" tabIndex={-1}>
    <div className="store-width">
      <p className="store-kicker">How it works</p>
      <div className="section-heading">
        <h2 id="story-title" className="display-type">One tin. Three lives.</h2>
        <Link href="/dashboard/plants" className="store-link">My plants <ArrowUpRight size={18} aria-hidden="true" /></Link>
      </div>
      <ol>
        {steps.map(({ title, copy, icon: Icon }, i) => <li key={title}>
          <div aria-hidden="true"><Icon size={32} strokeWidth={1.6} /><span>0{i + 1}</span></div>
          <h3>{title}</h3>
          <p>{copy}</p>
        </li>)}
      </ol>
    </div>
  </section>
}
