const fallback = "/dashboard"

export function safeNextPath(value: string | null) {
  if (!value?.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u001f]/.test(value)) {
    return fallback
  }
  try {
    const url = new URL(value, "https://shop.invalid")
    if (url.origin !== "https://shop.invalid" || url.pathname.startsWith("//")) return fallback
    if (/^\/(login|register|callback|onboarding|api|_next)(\/|$)/i.test(url.pathname)) return fallback
    return url.pathname + url.search + url.hash
  } catch {
    return fallback
  }
}
