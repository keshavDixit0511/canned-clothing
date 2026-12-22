import { registryEnabled } from "@/server/tins"
import { EcoCounterSection } from "@/components/home/EcoCounterSection"
import { LeaderBoardSection } from "@/components/home/LeaderBoardSection"
import { LifeCycleSection } from "@/components/home/LifeCycleSection"
import { HeroSection } from "@/components/home/HeroSection"
import { ProductsSection } from "@/components/home/ProductsSection"

export const metadata = { alternates: { canonical: "/" } }

export default function HomePage() {
  return (
    <div className="store-home">
      <HeroSection />
      <ProductsSection />
      <LifeCycleSection />
      {registryEnabled() && <><EcoCounterSection /><LeaderBoardSection /></>}
    </div>
  )
}
