"use client"

import { useSearchParams } from "next/navigation"
import { CompleteSignIn } from "@/components/auth/CompleteSignIn"
import { safeNextPath } from "@/lib/auth/redirect"

export default function AuthCallbackPage() {
  const params = useSearchParams()
  return <CompleteSignIn next={safeNextPath(params.get("next"))} />
}
