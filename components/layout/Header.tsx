// components/layout/Header.tsx

"use client"

import { Search, ShoppingBag } from "lucide-react"
import { Brand } from "./Brand"
import { WAITLIST_ONLY } from "@/lib/commerce"
import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import Image from "next/image"
import { usePathname } from "next/navigation"
import { useClerk, useUser } from "@clerk/nextjs"
import { useCart } from "@/hooks/useCart"
import { getDisplayName, getInitials } from "@/lib/profile"
import { cn } from "@/lib/utils"

// ─── Types ─────────────────────────────────────────────────────────────────────

interface UserStats {
  clerkId: string
  isAdmin: boolean
  name: string
  image: string | null
  plantsCount: number
  leaderboardPoints: number
  leaderboardRank: number | null
}

function CartButton() {
  const count = useCart()
  return <Link href="/cart" className="nav-action relative" aria-label={"Cart, " + count + " items"}>
    <ShoppingBag aria-hidden="true" size={20} />
    {count > 0 && <span className="absolute top-0 right-0 rounded-full bg-emerald-200 px-1.5 text-xs font-bold text-emerald-950">{count}</span>}
  </Link>
}

function UserMenu({ user }: { user: UserStats }) {
  const { signOut } = useClerk()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener("mousedown", handler)
    return () => document.removeEventListener("mousedown", handler)
  }, [open])

  const handleLogout = async () => {
    try {
      await signOut({ redirectUrl: "/login" })
    } catch {
      window.alert("Could not sign out. Please try again.")
    }
  }

  const initials = getInitials(user.name, "EU")

  const menuItems = [
    ...(user.isAdmin ? [{ label: "Admin", href: "/admin", emoji: "⚙" }] : []),
    { label: "Dashboard",   href: "/dashboard",          emoji: "📊" },
    { label: "My Plants",   href: "/dashboard/plants",   emoji: "🌱" },
    { label: "Eco Impact",  href: "/dashboard/eco-impact", emoji: "🌍" },
    { label: "Leaderboard", href: "/dashboard/leaderboard", emoji: "🏆" },
    { label: "Orders",      href: "/orders",              emoji: "📦" },
    { label: "Profile",     href: "/dashboard/profile",   emoji: "👤" },
  ]

  return (
    <div ref={ref} className="relative" onKeyDown={e => {
      if (e.key === "Escape" && open) {
        setOpen(false)
        trigger.current?.focus()
      }
    }} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false) }}>
      <button
        ref={trigger} aria-expanded={open} aria-controls={open ? "account-panel" : undefined}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "relative flex size-11 items-center justify-center rounded-full",
          "border border-white/10 bg-white/5 hover:border-white/25 hover:bg-white/10",
          "transition-all duration-200 overflow-hidden"
        )}
        aria-label="User menu"
      >
        {user.image ? (
          <Image src={user.image} alt={user.name} fill sizes="36px" className="object-cover" />
        ) : (
          <span className="font-['Syne'] text-xs font-bold text-white/70">{initials}</span>
        )}
      </button>

      {/* Dropdown */}
      {open && (
        <div id="account-panel" className={cn(
          "absolute right-0 top-full mt-2 w-60 z-50 max-h-[calc(100dvh-10rem)] overflow-y-auto",
          "rounded-2xl border border-white/10 bg-[#0a1a10]/95 backdrop-blur-xl shadow-2xl shadow-black/50",
          "animate-[fadeDown_0.2s_ease]"
        )}>
          {/* User info */}
          <div className="border-b border-white/8 px-4 py-3">
            <p className="font-['Syne'] text-sm font-bold text-white truncate">{user.name}</p>
            <div className="mt-1.5 flex items-center gap-3">
              <span className="text-xs text-emerald-400">🌱 {user.plantsCount} plants</span>
              <span className="text-xs text-amber-400">⭐ {user.leaderboardPoints.toLocaleString("en-IN")} pts</span>
            </div>
          </div>

          {/* Menu items */}
          <div className="p-1.5 space-y-0.5">
            {menuItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl px-3 py-2 min-h-11",
                  "text-sm text-white/80 hover:text-white hover:bg-white/8",
                  "transition-all duration-150"
                )}
              >
                <span aria-hidden="true" className="text-base w-5 text-center">{item.emoji}</span>
                {item.label}
              </Link>
            ))}
          </div>

          {/* Logout */}
          <div className="border-t border-white/8 p-1.5">
            <button
              onClick={handleLogout}
              className={cn(
                "flex w-full items-center gap-2.5 rounded-xl px-3 py-2 min-h-11",
                "text-sm text-red-300 hover:text-red-200 hover:bg-red-400/8",
                "transition-all duration-150"
              )}
            >
              <span aria-hidden="true" className="text-base w-5 text-center">🚪</span>
              Sign out
            </button>
          </div>
        </div>
      )}

      <style jsx>{`
        @keyframes fadeDown {
          from { opacity: 0; transform: translateY(-6px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  )
}

// ─── Header ────────────────────────────────────────────────────────────────────

export function Header() {
  const pathname = usePathname()
  const [user, setUser] = useState<UserStats | null>(null)
  const { isLoaded: clerkLoaded, isSignedIn: clerkSignedIn, user: clerkUser } = useUser()
  const clerkId = clerkUser?.id
  const [gardenVersion, refreshGarden] = useState(0)
  useEffect(() => {
    const refresh = () => refreshGarden(value => value + 1)
    window.addEventListener("garden-change", refresh)
    return () => window.removeEventListener("garden-change", refresh)
  }, [])

  // Fetch user + stats
  useEffect(() => {
    if (!clerkSignedIn || !clerkId || ["/login", "/register", "/callback"].includes(pathname)) return
    let active = true
    ;(async () => {
      try {
        const [ecoRes, lbRes, profileRes] = await Promise.all([
          fetch("/api/eco", { credentials: "include", cache: "no-store" }),
          fetch("/api/leaderboard/me", { credentials: "include", cache: "no-store" }),
          fetch("/api/profile", { credentials: "include", cache: "no-store" }),
        ])
        if (!ecoRes.ok || !profileRes.ok) {
          if (active) setUser(null)
          return
        }
        const [eco, lb, profile] = await Promise.all([
          ecoRes.json(),
          lbRes.ok ? lbRes.json() : { points: 0, rank: null },
          profileRes.json(),
        ])
        if (!active) return
        setUser({
          clerkId,
          isAdmin: profile.role === "ADMIN",
          name: profile.name ?? "ESTHETIQUE User",
          image: profile.image ?? null,
          plantsCount: eco.treesPlanted ?? 0,
          leaderboardPoints: lb.points ?? 0,
          leaderboardRank: lb.rank ?? null,
        })
      } catch {
        // Not logged in — header renders without user section
      }
    })()
    return () => { active = false }
  }, [pathname, clerkSignedIn, clerkId, gardenVersion])

  const current = user?.clerkId === clerkUser?.id ? user : null
  const sessionUser =
    clerkLoaded && clerkSignedIn && clerkUser
      ? {
          clerkId: clerkUser.id,
          isAdmin: current?.isAdmin ?? false,
          name: getDisplayName({
            name: current?.name ?? clerkUser.fullName ?? null,
            firstName: clerkUser.firstName ?? null,
            lastName: clerkUser.lastName ?? null,
            email: clerkUser.primaryEmailAddress?.emailAddress ?? null,
          }),
          image: clerkUser.imageUrl ?? null,
          plantsCount: current?.plantsCount ?? 0,
          leaderboardPoints: current?.leaderboardPoints ?? 0,
          leaderboardRank: current?.leaderboardRank ?? null,
        }
      : null

  const links = [
    { label: "Collection", href: "/products" },
    { label: "How it works", href: "/#how-it-works" },
    { label: "Dashboard", href: "/dashboard" },
    { label: "Leaderboard", href: "/dashboard/leaderboard" },
  ]

  return <header className="store-header">
    <div className="store-width">
      <Brand />
      <nav className="desktop-nav" aria-label="Main">
        {links.map(({ label, href }) => <Link key={href} href={href}
          aria-current={pathname === href ? "page" : undefined}>{label}</Link>)}
      </nav>
      <div className="nav-actions">
        <Link href="/products#search" aria-label="Search collection" className="nav-action"
          onNavigate={event => {
            const field = document.getElementById("search")
            if (pathname === "/products" && field) {
              event.preventDefault()
              field.scrollIntoView({ block: "center" })
              field.focus()
            }
          }}>
          <Search aria-hidden="true" size={21} />
        </Link>
        {!WAITLIST_ONLY && <CartButton />}
        {sessionUser ? <UserMenu user={sessionUser} key={pathname} /> : <>
          <Link className="nav-action sign-in" href="/login">Sign in</Link>
          <Link className="join-link" href="/register">Get started</Link>
        </>}
      </div>
    </div>
  </header>
}
