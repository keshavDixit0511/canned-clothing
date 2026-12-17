import { cache } from "react"
import { redirect } from "next/navigation"
import { getSession } from "@/lib/auth"

// Layouts and pages can render in parallel, so gate each privileged query.
export const requireAdminPage = cache(async () => {
  const session = await getSession()
  if (!session) redirect("/login?redirect=/admin")
  if (session.role !== "ADMIN") redirect("/")
  return session
})
