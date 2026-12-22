import Link from "next/link"
import { ArrowDown, ArrowUpRight } from "lucide-react"
import { WAITLIST_ONLY } from "@/lib/commerce"
import ThreeDTin from "@/components/visual/ThreeDTin"

export function HeroSection() {
  return <section className="store-hero" aria-labelledby="hero-title">
    <div className="store-width hero-grid">
      <div className="hero-title">
        <p className="store-kicker">{WAITLIST_ONLY ? "Collection preview" : "Test collection"}</p>
        <h1 id="hero-title" className="display-type">Wear it.<br/>Plant it.<br/><span>Grow it.</span></h1>
      </div>
      <ThreeDTin />
      <div className="hero-copy">
        <p>A shirt, a packet of seeds and a tin that becomes a planter. {WAITLIST_ONLY
          ? "Pick a design and join its waitlist for launch updates."
          : "Explore the collection and find your size."}</p>
        <div className="hero-links">
          <Link href="/products" className="store-primary">Explore the collection <ArrowUpRight size={19} aria-hidden="true" /></Link>
          <a href="#how-it-works" className="store-link">How it works <ArrowDown size={17} aria-hidden="true" /></a>
        </div>
      </div>
    </div>
  </section>
}
