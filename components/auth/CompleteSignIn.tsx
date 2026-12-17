"use client"

import { useEffect, useState } from "react"
import { ClerkFailed, useAuth, useClerk } from "@clerk/nextjs"

export function CompleteSignIn({ next }: { next: string }) {
  const { isLoaded, userId } = useAuth()
  const { signOut } = useClerk()
  const [error, setError] = useState("")
  const [attempt, setAttempt] = useState(0)
  const login = "/login?next=" + encodeURIComponent(next)

  useEffect(() => {
    if (!isLoaded) return
    if (!userId) {
      window.location.replace(login)
      return
    }
    const controller = new AbortController()
    async function finish() {
      try {
        const response = await fetch("/api/auth/clerk-sync", {
          method: "POST", cache: "no-store", signal: controller.signal,
        })
        const data = await response.json()
        if (controller.signal.aborted) return
        if (!response.ok || typeof data.needsOnboarding !== "boolean") {
          setError(data.error || "Unable to load your account. Please try again.")
          return
        }
        // Start with a fresh server component tree and cart after switching accounts.
        window.location.replace(data.needsOnboarding ? "/onboarding?next=" + encodeURIComponent(next) : next)
      } catch {
        if (!controller.signal.aborted) setError("Unable to reach the store. Please retry.")
      }
    }
    void finish()
    return () => controller.abort()
  }, [isLoaded, userId, next, login, attempt])

  return (
    <section className="mx-auto my-24 max-w-md rounded-3xl border border-white/10 bg-white/5 p-8 text-center">
      <ClerkFailed>
        <a className="text-emerald-300" href={login}>Sign-in could not load. Try again</a>
      </ClerkFailed>
      {error ? <>
        <h1 className="text-2xl font-bold">We couldn&apos;t open your account</h1>
        <p role="alert" className="my-5 text-sm text-red-200">{error}</p>
        <button className="rounded-xl bg-emerald-400 px-5 py-3 font-bold text-black"
          onClick={() => { setError(""); setAttempt(n => n + 1) }}>Try again</button>
        <button className="mt-4 block w-full text-sm text-emerald-300"
          onClick={() => void signOut({ redirectUrl: login })}>Sign out and switch account</button>
      </> : <p role="status" className="text-emerald-200">Opening your account…</p>}
    </section>
  )
}
