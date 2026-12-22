// app/scan/[code]/page.tsx

"use client"

import { useEffect, useState } from "react"
import { useParams } from "next/navigation"
import { useAuth } from "@clerk/nextjs"
import { PLANT_STAGE_ORDER as STAGE_ORDER, REGISTRATION_POINTS, LOG_POINTS, getStageRewardPoints } from "@/lib/plant-progress"
import { Reminders } from "@/components/eco/Reminders"
import { shopRequest } from "@/lib/shop-request"
import Link from "next/link"
import Image from "next/image"
import { cn } from "@/lib/utils"
import { formatDate, timeAgo } from "@/lib/utils"
import { getPlantStageProgress } from "@/lib/helpers"
import { parseApiResponse, errorFromUnknown } from "@/lib/api-client"
import { API, SUPPORT_EMAIL } from "@/lib/constants"
import type { GrowthLog, Plant, PlantStage, QRScanResponse } from "@/types/plant"

export const dynamic = "force-dynamic"

// ─── Types ─────────────────────────────────────────────────────────────────────

const STAGE_CONFIG: Record<PlantStage, {
  label: string; emoji: string;
  color: string; glow: string; bgGlow: string; quest: string
}> = {
  SEEDED:  {
    label: "Seeded",  emoji: "🌱",
    color: "text-amber-400",   glow: "#f59e0b", bgGlow: "bg-amber-500/20",
    quest: "Follow the sowing instructions on your seed packet. Look for the first shoot.",
  },
  SPROUT:  {
    label: "Sprouting", emoji: "🌿",
    color: "text-lime-400",    glow: "#a3e635", bgGlow: "bg-lime-500/20",
    quest: "Look for new leaves and follow the light guidance on the packet.",
  },
  GROWING: {
    label: "Growing",  emoji: "🪴",
    color: "text-green-400",   glow: "#4ade80", bgGlow: "bg-green-500/20",
    quest: "Check soil moisture regularly and give the roots room to grow.",
  },
  MATURE:  {
    label: "Mature 🏆", emoji: "🌳",
    color: "text-emerald-400", glow: "#34d399", bgGlow: "bg-emerald-500/20",
    quest: "Keep a record of new leaves, flowers or harvests.",
  },
}

const BADGES = [
  { id: "first_scan",    emoji: "🔍", label: "First Scan",     desc: "Scanned your first tin" },
  { id: "sprout",        emoji: "🌿", label: "Sprouted",       desc: "Reached Sprout stage" },
  { id: "grower",        emoji: "🪴", label: "Green Thumb",    desc: "Reached Growing stage" },
  { id: "champion",      emoji: "🏆", label: "Eco Champion",   desc: "Fully matured a plant" },
  { id: "logger",        emoji: "📸", label: "Documenter",     desc: "Logged 3+ growth entries" },
]

// ─── Particle Background ──────────────────────────────────────────────────────

const PARTICLE_SPECS = Array.from({ length: 18 }, (_, index) => ({
  key: index,
  size: 2 + (index % 4),
  left: (index * 13) % 100,
  top: (index * 19) % 100,
  color: index % 3 === 0 ? "#34d399" : index % 3 === 1 ? "#a3e635" : "#6ee7b7",
  shadow: index % 2 === 0 ? "#34d39960" : "#a3e63560",
  duration: 6 + (index % 5) * 2,
  delay: (index % 5) * 0.8,
}))

function getDaysSinceCreated(createdAt: string) {
  return Math.floor((Date.now() - new Date(createdAt).getTime()) / 86400000)
}

function Particles() {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden">
      {PARTICLE_SPECS.map((particle) => (
        <div
          key={particle.key}
          className="absolute rounded-full opacity-0"
          style={{
            width: `${particle.size}px`,
            height: `${particle.size}px`,
            left: `${particle.left}%`,
            top: `${particle.top}%`,
            background: particle.color,
            boxShadow: `0 0 6px 2px ${particle.shadow}`,
            animation: `floatParticle ${particle.duration}s ease-in-out ${particle.delay}s infinite`,
          }}
        />
      ))}
      <style jsx>{`
        @keyframes floatParticle {
          0%   { opacity: 0; transform: translateY(0px) scale(0.5); }
          20%  { opacity: 0.8; }
          80%  { opacity: 0.6; }
          100% { opacity: 0; transform: translateY(-120px) scale(1.2); }
        }
      `}</style>
    </div>
  )
}

function StageTimeline({ stage }: { stage: PlantStage }) {
  const currentIdx = STAGE_ORDER.indexOf(stage)

  return (
    <div className="flex items-center w-full">
      {STAGE_ORDER.map((s, idx) => {
        const cfg = STAGE_CONFIG[s]
        const isDone    = idx < currentIdx
        const isCurrent = idx === currentIdx
        const isLocked  = idx > currentIdx

        return (
          <div key={s} className="flex items-center flex-1">
            <div className="flex flex-col items-center gap-1.5 flex-1">
              <div className="relative">
                <div className={cn(
                  "h-11 w-11 rounded-full border-2 flex items-center justify-center text-xl",
                  "transition-all duration-500",
                  isCurrent ? "border-current scale-110" : isDone ? "border-white/30" : "border-white/10",
                  isCurrent ? cfg.color : "",
                  isCurrent ? cfg.bgGlow : isDone ? "bg-white/8" : "bg-white/3",
                )}>
                  {isLocked ? <span className="text-sm text-white/20">🔒</span> : cfg.emoji}
                </div>
                {isCurrent && (
                  <div
                    className="absolute inset-0 rounded-full blur-md opacity-50 animate-pulse"
                    style={{ background: cfg.glow }}
                  />
                )}
                {isDone && (
                  <div className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-emerald-400 flex items-center justify-center">
                    <span className="text-[8px]">✓</span>
                  </div>
                )}
              </div>
              <span className={cn(
                "text-[9px] font-bold uppercase tracking-wider",
                isCurrent ? cfg.color : isDone ? "text-white/40" : "text-white/15"
              )}>
                {cfg.label.replace(" 🏆", "")}
              </span>
            </div>

            {idx < STAGE_ORDER.length - 1 && (
              <div className={cn(
                "h-px w-4 shrink-0 -mt-5 transition-all duration-700",
                isDone ? "bg-emerald-400/50" : "bg-white/8"
              )} />
            )}
          </div>
        )
      })}
    </div>
  )
}

// ─── Badge Grid ───────────────────────────────────────────────────────────────

function BadgeGrid({ plant }: { plant: Plant }) {
  const earned = new Set<string>()
  earned.add("first_scan")
  if (["SPROUT","GROWING","MATURE"].includes(plant.stage)) earned.add("sprout")
  if (["GROWING","MATURE"].includes(plant.stage)) earned.add("grower")
  if (plant.stage === "MATURE") earned.add("champion")
  if (plant.growthLogs.length >= 3) earned.add("logger")

  return (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
      {BADGES.map((badge) => {
        const has = earned.has(badge.id)
        return (
          <div
            key={badge.id}
            title={has ? badge.desc : "Locked"}
            className={cn(
              "flex flex-col items-center gap-1.5 rounded-xl p-2.5 border transition-all duration-300",
              has
                ? "border-white/15 bg-white/8 cursor-default"
                : "border-white/5 bg-white/3 opacity-40 grayscale"
            )}
          >
            <span className="text-2xl">{badge.emoji}</span>
            <span className={cn("text-[9px] font-bold text-center leading-tight uppercase tracking-wide",
              has ? "text-white/70" : "text-white/20"
            )}>
              {badge.label}
            </span>
          </div>
        )
      })}
    </div>
  )
}

// ─── Growth Log ───────────────────────────────────────────────────────────────

function GrowthLogFeed({ logs }: { logs: GrowthLog[] }) {
  if (logs.length === 0) {
    return (
      <p className="text-sm text-white/30 py-2">
        No growth logs yet. Be the first to document this plant&apos;s journey!
      </p>
    )
  }

  return (
    <ul className="space-y-3">
      {logs.map((log, idx) => (
        <li
          key={log.id}
          className={cn(
            "flex gap-3 rounded-xl border border-white/8 bg-white/3 p-3",
            "opacity-0 translate-y-2 animate-[fadeUp_0.4s_ease_forwards]"
          )}
          style={{ animationDelay: `${idx * 70}ms` }}
        >
          {log.image && (
            <div className="relative h-14 w-14 rounded-lg object-cover shrink-0 border border-white/10 overflow-hidden">
              <Image
                src={log.image}
                alt="Growth"
                fill
                sizes="56px"
                className="object-cover"
              />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-sm text-white/75 leading-relaxed break-words">
              {log.note ?? "Growth logged"}
            </p>
            <p className="mt-1 text-[11px] text-white/30">{timeAgo(log.createdAt)}</p>
          </div>
        </li>
      ))}
    </ul>
  )
}

// ─── Add Growth Log Form ──────────────────────────────────────────────────────

function AddLogForm({
  plantId, onSuccess,
}: {
  plantId: string
  onSuccess: (log: GrowthLog) => void
}) {
  const [note, setNote]       = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState<string | null>(null)
  const [open, setOpen]       = useState(false)

  const handleSubmit = async () => {
    if (!note.trim() || loading) return
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(API.plantLog, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ plantId, note }),
      })
      const parsed = await parseApiResponse<GrowthLog>(res)
      if (!parsed.ok) throw new Error(parsed.error)

      onSuccess(parsed.data)
      setNote("")
      setOpen(false)
    } catch (error: unknown) {
      setError(errorFromUnknown(error, "Failed to log growth"))
    } finally {
      setLoading(false)
    }
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className={cn(
          "w-full rounded-xl border border-dashed border-emerald-400/30 py-3",
          "text-sm font-medium text-emerald-400/70 hover:text-emerald-400",
          "hover:border-emerald-400/50 hover:bg-emerald-400/5 transition-all duration-200"
        )}
      >
        + Log today&apos;s growth
      </button>
    )
  }

  return (
    <div className="rounded-xl border border-emerald-400/20 bg-emerald-400/5 p-4 space-y-3">
      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Describe what you see today - new leaves, height, color..."
        rows={3}
        className={cn(
          "w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2.5",
          "text-sm text-white/80 placeholder:text-white/25 resize-none",
          "focus:outline-none focus:border-emerald-400/40 transition-colors"
        )}
      />
      {error && <p className="text-xs text-red-400">{error}</p>}
      <div className="flex gap-2">
        <button
          onClick={handleSubmit}
          disabled={loading || !note.trim()}
          className={cn(
            "flex-1 rounded-lg bg-emerald-500 py-2 text-sm font-semibold text-white",
            "transition-all duration-200 hover:bg-emerald-400",
            "disabled:opacity-40 disabled:cursor-not-allowed"
          )}
        >
          {loading ? "Saving..." : "Save Log"}
        </button>
        <button
          onClick={() => { setOpen(false); setNote(""); setError(null) }}
          className="rounded-lg border border-white/10 px-4 py-2 text-sm text-white/50 hover:text-white/80 transition-colors"
        >
          Cancel
        </button>
      </div>
    </div>
  )
}

// ─── Reminder Form ────────────────────────────────────────────────────────────

function Support() {
  return <p className="text-sm text-white/70">
    Damaged label or unexpected claim? Keep the serial and your proof of purchase.
    {SUPPORT_EMAIL ? <a className="ml-2 underline" href={"mailto:" + SUPPORT_EMAIL}>Contact support</a>
      : " Contact the seller who supplied your tin."}
  </p>
}

export default function ScanPage() {
  const { code } = useParams<{ code: string }>()
  const { userId } = useAuth()
  return <Scan key={code + ":" + userId} code={code} signedIn={!!userId} />
}

function Scan({ code, signedIn }: { code: string, signedIn: boolean }) {
  const [result, setResult] = useState<QRScanResponse | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [justRegistered, setJustRegistered] = useState(false)
  const [activeTab, setActiveTab] = useState<"overview" | "logs" | "guide" | "badges">("overview")
  const loginHref = "/login?redirect=" + encodeURIComponent("/scan/" + encodeURIComponent(code))
  useEffect(() => {
    let active = true
    shopRequest<QRScanResponse>(API.plants + "?qrCode=" + encodeURIComponent(code), "GET")
      .then(next => { if (active) setResult(next) })
      .catch(e => { if (active) setError(e.message) })
    return () => { active = false }
  }, [code])

  async function claim() {
    setBusy(true)
    setError("")
    try {
      const { data } = await shopRequest<{ data: Plant }>(API.plantRegister, "POST", { qrCode: code })
      setResult({ isOwner: true, plant: data })
      setJustRegistered(true)
      window.dispatchEvent(new Event("garden-change"))
    } catch (e) { setError((e as Error).message) }
    finally { setBusy(false) }
  }

  async function advance(plant: Plant, stage: PlantStage) {
    setBusy(true)
    setError("")
    try {
      const updated = await shopRequest<Plant>(API.plants, "PATCH", { plantId: plant.id, stage })
      setResult({ isOwner: true, plant: updated })
      setJustRegistered(false)
      window.dispatchEvent(new Event("garden-change"))
    } catch (e) { setError((e as Error).message) }
    finally { setBusy(false) }
  }

  if (!result) return <div className="shop-page max-w-lg">
    {error ? <>
      <h1>Check your label</h1>
      <p role="alert">{error}</p>
      <Support />
      <button className="shop-button" onClick={() => window.location.reload()}>Check again</button>
    </> : <p role="status">Checking your tin…</p>}
  </div>

  if (!result.isOwner) {
    const preview = result.plant ?? result.tin
    return <div className="shop-page max-w-lg">
      <section className="shop-panel space-y-5">
        <p className="text-xs font-bold tracking-widest uppercase text-emerald-300">Tin garden · {preview.product?.name.replace(/^DK\s+/i, "")}</p>
        <span aria-hidden className="block text-6xl">{result.plant ? STAGE_CONFIG[result.plant.stage].emoji : "🌱"}</span>
        <h1>{preview.seedType}</h1>
        {result.plant ? <>
          <p>Already claimed · {STAGE_CONFIG[result.plant.stage].label}</p>
          <p>The journal and watering schedule are private to the grower.</p>
          <Link className="shop-button" href={signedIn ? "/dashboard/plants" : loginHref}>{signedIn ? "My plants" : "Sign in as the owner"}</Link>
        </> : <>
          <p>Claim this tin once to start your private growth journal and earn {REGISTRATION_POINTS} Green Points.</p>
          {signedIn
            ? <button className="shop-button primary" disabled={busy} onClick={claim}>{busy ? "Claiming…" : "Claim my tin"}</button>
            : <Link href={loginHref} className="shop-button primary">Sign in to claim</Link>}
        </>}
        {error && <p role="alert">{error} <button className="underline" onClick={() => window.location.reload()}>Check status</button></p>}
      </section>
      <Support />
    </div>
  }

  const { plant } = result
  const logs = plant.growthLogs
  const nextStage = STAGE_ORDER[STAGE_ORDER.indexOf(plant.stage) + 1]
  const handleLogAdded = (log: GrowthLog) => {
    setResult({ isOwner: true, plant: { ...plant, growthLogs: [log, ...logs] } })
    setJustRegistered(false)
    window.dispatchEvent(new Event("garden-change"))
  }
  const cfg = STAGE_CONFIG[plant.stage]

  const tabs = [
    { id: "overview", label: "Overview",  emoji: "🌿" },
    { id: "logs",     label: "Growth Log", emoji: "📸" },
    { id: "guide",    label: "Care Guide", emoji: "📖" },
    { id: "badges",   label: "Badges",    emoji: "🏆" },
  ] as const

  return (
    <div className="min-h-screen bg-[#050d0a] pb-20">
      <Particles />

      {/* ── Just registered banner ── */}
      {justRegistered && (
        <div className="sticky top-0 z-50 bg-emerald-500 px-4 py-3 text-center text-sm font-semibold text-white animate-[slideDown_0.4s_ease]">
          Tin registered · +{REGISTRATION_POINTS} Green Points
        </div>
      )}

      <div className="mx-auto max-w-lg px-4 pt-8 space-y-6">

        {/* ── Hero card ── */}
        <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#0a1f14] to-[#071209] p-6">
          {/* Big ambient glow */}
          <div
            className="absolute -top-16 -right-16 h-48 w-48 rounded-full blur-3xl opacity-20 pointer-events-none"
            style={{ background: cfg.glow }}
          />
          <div className="absolute bottom-0 left-0 h-px w-full bg-gradient-to-r from-transparent via-white/10 to-transparent" />

          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-white/30 mb-1">
                {plant.product?.name ?? "Tin Garden"}
              </p>
              <h1 className="font-['Syne'] text-3xl font-black text-white leading-tight capitalize">
                {plant.seedType} Plant
              </h1>
              <div className="mt-2 flex items-center gap-2">
                <span className={cn(
                  "rounded-full border px-2.5 py-0.5 text-xs font-bold",
                  cfg.color,
                  cfg.bgGlow,
                  "border-current/30"
                )}>
                  {cfg.emoji} {cfg.label}
                </span>
                <span className="text-xs text-white/30">
                  Since {formatDate(plant.createdAt)}
                </span>
              </div>
            </div>

            {/* Big emoji */}
            <div
              className="text-6xl relative"
              style={{ filter: `drop-shadow(0 0 12px ${cfg.glow}80)` }}
            >
              {cfg.emoji}
            </div>
          </div>

          {/* Care tip */}
          <div className="mt-4 rounded-xl border border-white/8 bg-white/3 px-3 py-2.5 flex items-start gap-2">
            <span className="text-base shrink-0">⚔️</span>
            <p className="text-xs text-white/55 leading-relaxed">
              <span className="font-semibold text-white/80">Care tip · </span>
              {cfg.quest}
            </p>
          </div>
        </div>

        {/* ── Stage timeline ── */}
        <div className="rounded-2xl border border-white/10 bg-white/5 backdrop-blur-xl p-5">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-white/30 mb-4">
            Growth Journey
          </p>
          <StageTimeline stage={plant.stage} />
        </div>

        {nextStage && <section className="shop-panel space-y-3">
          <p className="text-sm">Only update the stage when you see the change. You cannot go back.</p>
          <button className="shop-button primary" disabled={busy} onClick={() => advance(plant, nextStage)}>
            Mark as {STAGE_CONFIG[nextStage].label} · +{getStageRewardPoints(nextStage)} points
          </button>
        </section>}
        {error && <p role="alert">{error}</p>}

        {/* ── Tabs ── */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 rounded-xl border border-white/10 bg-white/5 p-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "flex-1 rounded-lg py-2 text-xs font-semibold transition-all duration-200",
                activeTab === tab.id
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/30"
                  : "text-white/35 hover:text-white/60"
              )}
            >
              <span className="hidden sm:inline">{tab.emoji} </span>{tab.label}
            </button>
          ))}
        </div>

        {/* ── Tab Content ── */}
        <div className="space-y-4" key={activeTab}>

          {/* Overview */}
          {activeTab === "overview" && (
            <div className="space-y-4 animate-[fadeUp_0.3s_ease]">
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: "Stage Progress", value: `${Math.round(getPlantStageProgress(plant.stage) * 100)}%`, emoji: "📈" },
                  { label: "Growth Logs",    value: logs.length,    emoji: "📸" },
                  { label: "Days Growing",
                    value: getDaysSinceCreated(plant.createdAt),
                    emoji: "📅" },
                  { label: "Points per entry", value: LOG_POINTS, emoji: "⭐" },
                ].map(({ label, value, emoji }) => (
                  <div key={label} className="rounded-xl border border-white/8 bg-white/5 p-3.5">
                    <span className="text-xl">{emoji}</span>
                    <p className="font-['Syne'] text-2xl font-bold text-white mt-1">{value}</p>
                    <p className="text-[11px] text-white/40 mt-0.5">{label}</p>
                  </div>
                ))}
              </div>
              <Reminders plantId={plant.id} />
            </div>
          )}

          {/* Growth Logs */}
          {activeTab === "logs" && (
            <div className="space-y-3 animate-[fadeUp_0.3s_ease]">
              <AddLogForm plantId={plant.id} onSuccess={handleLogAdded} />
              <GrowthLogFeed logs={logs} />
            </div>
          )}

          {/* Care Guide */}
          {activeTab === "guide" && (
            <div className="animate-[fadeUp_0.3s_ease]">
              <div className="rounded-2xl border border-white/10 bg-white/5 p-5 space-y-4">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-white/30">
                  {plant.seedType} Care Guide
                </p>
                {STAGE_ORDER.map((s) => {
                  const c = STAGE_CONFIG[s]
                  const isActive = s === plant.stage
                  const isLocked = STAGE_ORDER.indexOf(s) > STAGE_ORDER.indexOf(plant.stage)
                  return (
                    <div
                      key={s}
                      className={cn(
                        "rounded-xl border p-3.5 transition-all",
                        isActive ? "border-emerald-400/30 bg-emerald-400/8" : "border-white/8 bg-white/3",
                        isLocked ? "opacity-40" : ""
                      )}
                    >
                      <div className="flex items-center gap-2 mb-1.5">
                        <span>{isLocked ? "🔒" : c.emoji}</span>
                        <span className={cn("text-sm font-bold", isActive ? c.color : "text-white/60")}>
                          {c.label}
                        </span>
                        <span className="ml-auto text-[10px] text-white/25">+{s === "SEEDED" ? REGISTRATION_POINTS : getStageRewardPoints(s)} pts</span>
                      </div>
                      <p className="text-xs text-white/50 leading-relaxed">{c.quest}</p>
                    </div>
                  )
                })}
                <Link
                  href={`/dashboard/plants`}
                  className="block text-center text-xs text-emerald-400/70 hover:text-emerald-400 transition-colors"
                >
                  View full plant dashboard →
                </Link>
              </div>
            </div>
          )}

          {/* Badges */}
          {activeTab === "badges" && (
            <div className="animate-[fadeUp_0.3s_ease]">
              <div className="rounded-2xl border border-white/10 bg-white/5 p-5 space-y-4">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-white/30">
                  Your Achievements
                </p>
                <BadgeGrid plant={{ ...plant, growthLogs: logs }} />
                <p className="text-xs text-white/25 text-center">
                  {Object.values(BADGES).length - [...new Set([
                    "first_scan",
                    ...(["SPROUT","GROWING","MATURE"].includes(plant.stage) ? ["sprout"] : []),
                    ...(["GROWING","MATURE"].includes(plant.stage) ? ["grower"] : []),
                    ...(plant.stage === "MATURE" ? ["champion"] : []),
                    ...(logs.length >= 3 ? ["logger"] : []),
                  ])].length} badges still locked — keep growing to unlock them all
                </p>
              </div>
            </div>
          )}

        </div>
      </div>

      <style jsx>{`
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes slideDown {
          from { opacity: 0; transform: translateY(-100%); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes shimmer {
          0%   { transform: translateX(-100%); }
          100% { transform: translateX(200%); }
        }
      `}</style>
    </div>
  )
}
