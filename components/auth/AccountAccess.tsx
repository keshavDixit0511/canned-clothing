"use client"

import { ClerkFailed, ClerkLoading, SignIn, SignUp, useAuth } from "@clerk/nextjs"
import { useSearchParams } from "next/navigation"
import { Package, Sprout, Sparkles } from "lucide-react"
import { Card } from "@/components/ui/Card"
import { safeNextPath } from "@/lib/auth/redirect"
import { CompleteSignIn } from "./CompleteSignIn"

const appearance = {
  variables: {
    colorPrimary: "#34d399",
    colorPrimaryForeground: "#042019",
    colorBackground: "#0a1913",
    colorForeground: "#f4faf7",
    colorMutedForeground: "#b6c8bf",
    colorInput: "#101f18",
    colorInputForeground: "#ffffff",
    colorDanger: "#fca5a5",
    colorNeutral: "#e6fff2",
    borderRadius: "0.85rem",
    fontFamily: "inherit",
  },
  elements: {
    rootBox: "w-full max-w-md",
    cardBox: "w-full border border-white/10 shadow-2xl",
    card: "w-full",
    socialButtonsBlockButton: "border-white/20",
  },
}

export function AccountAccess({ mode }: { mode: "login" | "register" }) {
  const params = useSearchParams()
  const { isLoaded, isSignedIn } = useAuth()
  const next = safeNextPath(params.get("next") ?? params.get("redirect"))
  const query = "?next=" + encodeURIComponent(next)
  const finish = "/callback" + query
  const returning = mode === "login"

  if (isLoaded && isSignedIn) return <CompleteSignIn next={next} />

  return (
    <div className="relative mx-auto grid min-h-[calc(100svh-9rem)] max-w-6xl items-center gap-6 px-4 py-8 sm:px-6 lg:grid-cols-2 lg:gap-12">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_30%_35%,#34d39912,transparent_65%)]" />
      <Card variant="glow" accent="emerald" noPadding className="relative overflow-hidden p-6 sm:p-10">
        <p className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1 text-xs font-bold uppercase tracking-[0.18em] text-emerald-300">
          <Sparkles size={14} /> {returning ? "Welcome back" : "Join ESTHETIQUE"}
        </p>
        <h1 className="mt-5 text-4xl leading-tight text-white sm:text-5xl" style={{ fontFamily: "var(--font-bebas)" }}>
          {returning ? "Your account awaits." : "Create your account."}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-white/70 sm:text-base">
          {returning ? "Pick up where you left off with your orders and plants." : "Save your delivery details, track your orders and follow each seed from tin to sprout."}
        </p>
        <div className="mt-10 hidden gap-3 lg:grid">
          <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/20 p-4 text-white/80">
            <Package className="text-emerald-300" size={20} /> Your order history in one place
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/20 p-4 text-white/80">
            <Sprout className="text-emerald-300" size={20} /> Your plant journal and growth milestones
          </div>
        </div>
      </Card>

      <div className="relative flex min-w-0 justify-center">
        <ClerkLoading>
          <p role="status" className="py-12 text-sm text-emerald-200">Loading secure sign-in…</p>
        </ClerkLoading>
        <ClerkFailed>
          <div role="alert" className="py-12 text-center text-white/80">
            <p>Sign-in could not load. Check your connection and try again.</p>
            <button className="mt-4 text-emerald-300" onClick={() => location.reload()}>Reload</button>
          </div>
        </ClerkFailed>
        {returning ? (
          <SignIn routing="hash" appearance={appearance} signUpUrl={"/register" + query}
            forceRedirectUrl={finish} signUpForceRedirectUrl={finish} />
        ) : (
          <SignUp routing="hash" appearance={appearance} signInUrl={"/login" + query}
            forceRedirectUrl={finish} signInForceRedirectUrl={finish} />
        )}
      </div>
    </div>
  )
}
