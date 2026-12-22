"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { House, LayoutGrid, ShoppingBag, Sprout, Trophy, UserRound } from "lucide-react"
import { WAITLIST_ONLY } from "@/lib/commerce"
import { useCartStore } from "@/store/cartStore"

const tabs = [
  { label: "Home", href: "/", icon: House },
  { label: "Browse", href: "/products", icon: LayoutGrid },
  { label: "Plants", href: "/dashboard/plants", icon: Sprout },
  WAITLIST_ONLY ? { label: "Ranks", href: "/dashboard/leaderboard", icon: Trophy }
    : { label: "Cart", href: "/cart", icon: ShoppingBag },
  { label: "Account", href: "/dashboard", icon: UserRound },
]

export function MobileNav() {
  const path = usePathname()
  const count = useCartStore(state => state.count)
  const active = tabs.find(tab => tab.href === path) ??
    tabs.find(tab => path.startsWith(tab.href + "/"))
  return <nav className="mobile-tabs" aria-label="Mobile">
    {tabs.map(tab => <Link key={tab.href} href={tab.href} aria-current={active === tab ? "page" : undefined}>
      <tab.icon size={21} aria-hidden="true" strokeWidth={1.8} />
      {tab.label}
      {tab.href === "/cart" && count > 0 && <span className="sr-only">{count} items</span>}
    </Link>)}
  </nav>
}
