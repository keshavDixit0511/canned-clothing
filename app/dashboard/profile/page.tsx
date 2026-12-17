// app/dashboard/profile/page.tsx
"use client"

export const dynamic = "force-dynamic" 

import { useEffect, useState } from "react"
import Image from "next/image"
import { useClerk } from "@clerk/nextjs"
import { cn } from "@/lib/utils"
import { getDisplayName, getInitials } from "@/lib/profile"

interface ProfileData {
  name:  string | null
  firstName?: string | null
  lastName?: string | null
  email: string | null
  image: string | null
  role:  string
  gender?: string | null
  addressLine1?: string | null
  addressLine2?: string | null
  city?: string | null
  state?: string | null
  country?: string | null
  pincode?: string | null
  onboardingCompleted?: boolean
}

export default function ProfilePage() {
  const { signOut, openUserProfile } = useClerk()
  const [profile, setProfile] = useState<ProfileData | null>(null)
  const [loading, setLoading] = useState(true)

  // Edit state
  const [name, setName]       = useState("")
  const [saving, setSaving]   = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError]     = useState("")

  useEffect(() => {
    fetch("/api/profile", { credentials: "include", cache: "no-store" })
      .then((r) => {
        if (!r.ok) throw new Error("Unable to load profile")
        return r.json()
      })
      .then((data) => {
        if (data) {
          setProfile(data)
          setName(data.name ?? "")
        }
      })
      .catch(() => setError("Unable to load your profile."))
      .finally(() => setLoading(false))
  }, [])

  const handleSaveName = async () => {
    if (!name.trim()) return
    setSaving(true)
    setError("")
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() }),
      })
      if (!res.ok) throw new Error("Failed to save")
      setProfile(await res.json())
      setSuccess(true)
      setTimeout(() => setSuccess(false), 3000)
    } catch {
      setError("Could not update name. Try again.")
    } finally {
      setSaving(false)
    }
  }

  const handleLogout = async () => {
    try {
      await signOut({ redirectUrl: "/login" })
    } catch {
      setError("Could not sign out. Please try again.")
    }
  }

  const displayName = getDisplayName({
    name: profile?.name ?? null,
    firstName: profile?.firstName ?? null,
    lastName: profile?.lastName ?? null,
    email: profile?.email ?? null,
  })

  const initials = getInitials(displayName, "EU")

  if (loading) return (
    <div className="min-h-screen bg-[#060a06] flex items-center justify-center">
      <div className="h-10 w-10 rounded-full border-2 border-emerald-400/30 border-t-emerald-400 animate-spin" />
    </div>
  )

  return (
    <div className="min-h-screen bg-[#060a06] pb-20">
      <div className="mx-auto max-w-2xl px-4 sm:px-6 pt-24 space-y-8">

        {/* Header */}
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-white/30 mb-1">Account</p>
          <h1 className="font-['Bebas_Neue',_sans-serif] text-4xl sm:text-5xl text-white leading-none">
            Profile
          </h1>
        </div>

        {/* Avatar + basic info */}
        <div className="rounded-2xl border border-white/8 bg-white/3 p-6">
          <div className="flex items-center gap-5">
            {/* Avatar */}
            <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-white/8 text-xl font-black text-white/70"
              style={{ fontFamily: "var(--font-bebas, 'Bebas Neue', sans-serif)", fontSize: 24 }}>
              {profile?.image
                ? <Image src={profile.image} alt={displayName} fill sizes="64px" className="object-cover" />
                : initials
              }
            </div>
            <div>
              <p className="font-['Bebas_Neue',_sans-serif] text-2xl text-white leading-none">
                {displayName}
              </p>
              <p className="text-sm text-white/40 mt-0.5">{profile?.email}</p>
              <span className={cn(
                "mt-1.5 inline-block text-[10px] font-bold uppercase tracking-wider rounded-full border px-2 py-0.5",
                profile?.role === "ADMIN"
                  ? "border-purple-400/30 bg-purple-400/10 text-purple-400"
                  : "border-emerald-400/20 bg-emerald-400/8 text-emerald-400"
              )}>
                {profile?.role === "ADMIN" ? "⚡ Admin" : "🌱 Member"}
              </span>
            </div>
          </div>
        </div>

        {/* Edit name */}
        <div className="rounded-2xl border border-white/8 bg-white/3 p-6 space-y-4">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-white/30">Display Name</p>
          <div className="flex gap-3">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="flex-1 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white/80 placeholder:text-white/25 focus:outline-none focus:border-emerald-400/40 transition-colors"
              placeholder="Your name"
            />
            <button
              onClick={handleSaveName}
              disabled={saving || !name.trim() || name === profile?.name}
              className={cn(
                "rounded-xl px-5 py-2.5 text-sm font-bold text-white transition-all duration-200",
                "bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed"
              )}
            >
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
          {success && <p className="text-xs text-emerald-400">✓ Name updated</p>}
          {error   && <p className="text-xs text-red-400">{error}</p>}
        </div>

        <div className="rounded-2xl border border-white/8 bg-white/3 p-6 space-y-4">
          <h2 className="text-sm font-bold text-white">Sign-in and security</h2>
          <p className="text-sm text-white/70">Manage your email address, password and connected accounts.</p>
          <button onClick={() => openUserProfile()} className="rounded-xl border border-emerald-400/30 px-4 py-3 text-sm font-semibold text-emerald-300">
            Manage account
          </button>
        </div>

        {/* Danger zone */}
        <div className="rounded-2xl border border-red-400/15 bg-red-400/5 p-6 space-y-3">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-red-400/70">Account</p>
          <button
            onClick={handleLogout}
            className="w-full rounded-xl border border-red-400/20 bg-red-400/8 py-2.5 text-sm font-bold text-red-400 hover:bg-red-400/15 transition-all duration-200"
          >
            🚪 Sign Out
          </button>
        </div>

      </div>
    </div>
  )
}
