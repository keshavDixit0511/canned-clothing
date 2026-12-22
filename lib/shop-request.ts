export async function shopRequest<T>(url: string, method: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method, cache: "no-store", signal: AbortSignal.timeout(25000),
    headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  }).catch(() => null)
  const result = await res?.json().catch(() => null)
  if (!res || !result) throw new Error("Connection interrupted. Check the latest status before retrying.")
  if (!res.ok) throw new Error(result.error || "Please refresh and try again.")
  return result
}
