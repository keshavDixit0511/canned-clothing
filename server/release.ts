// The deployment contract is checked both during a hosted build and on server startup.
// Never include values in errors. Local builds can use development keys.
type Env = Record<string, string | undefined>

function parseUrl(value?: string) {
  try { return new URL(value ?? "") } catch { return undefined }
}

export function isLocalHost(host?: string) {
  return !!host && ["localhost", "127.0.0.1", "[::1]"].includes(host)
}

export function releaseErrors(env: Env, requireHosted = false) {
  const origin = parseUrl(env.NEXT_PUBLIC_APP_URL)
  const local = isLocalHost(origin?.hostname)
  if (!requireHosted && !env.VERCEL && !env.RELEASE_TARGET && local) return []
  const errors: string[] = []
  const live = env.RELEASE_TARGET === "production"
  if (!live && env.RELEASE_TARGET !== "staging") errors.push("RELEASE_TARGET")
  if (!origin || local || origin.protocol !== "https:" || origin.origin !== env.NEXT_PUBLIC_APP_URL) {
    errors.push("NEXT_PUBLIC_APP_URL")
  }
  const db = parseUrl(env.DATABASE_URL)
  if (!db || !["postgresql:", "postgres:"].includes(db.protocol) || isLocalHost(db.hostname) ||
      !["require", "verify-full"].includes(db.searchParams.get("sslmode") ?? "")) errors.push("DATABASE_URL")
  if (!env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.startsWith(live ? "pk_live_" : "pk_test_")) errors.push("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY")
  if (!env.CLERK_SECRET_KEY?.startsWith(live ? "sk_live_" : "sk_test_")) errors.push("CLERK_SECRET_KEY")
  if (!env.CLERK_WEBHOOK_SIGNING_SECRET?.startsWith("whsec_")) errors.push("CLERK_WEBHOOK_SIGNING_SECRET")
  if (env.NEXT_PUBLIC_STOREFRONT_MODE !== "waitlist") errors.push("NEXT_PUBLIC_STOREFRONT_MODE")
  if (env.TIN_REGISTRY_ENABLED === "true") errors.push("TIN_REGISTRY_ENABLED")
  if (env.RAZORPAY_KEY || env.RAZORPAY_SECRET || env.RAZORPAY_WEBHOOK_SECRET) errors.push("remove payment credentials")
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "")) errors.push("NEXT_PUBLIC_SUPPORT_EMAIL")
  const slugs = (env.WAITLIST_PRODUCT_SLUGS ?? "").split(",").map(item => item.trim())
  if (!slugs.every(value => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value))) errors.push("WAITLIST_PRODUCT_SLUGS")
  if (!/^[a-z0-9-]+$/i.test(env.TRUSTED_CLIENT_IP_HEADER ?? "")) errors.push("TRUSTED_CLIENT_IP_HEADER")
  if ((env.RATE_LIMIT_SECRET?.length ?? 0) < 32) errors.push("RATE_LIMIT_SECRET")
  if (env.UPLOAD_STORAGE === "local") errors.push("UPLOAD_STORAGE")
  return errors
}

export function assertRelease(env: Env, requireHosted = false) {
  const errors = releaseErrors(env, requireHosted)
  if (errors.length) throw new Error("Check release settings — " + errors.join(", "))
}
