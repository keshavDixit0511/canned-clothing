import Link from "next/link"
import { APP_NAME } from "@/lib/constants"

export function Brand() {
  return <Link href="/" aria-label={APP_NAME + " home"} className="store-brand">
    <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true" fill="currentColor">
      <path d="M1 8C1 3 5 1 10 1h21c0 5-4 8-10 8H1Zm0 4h23c0 5-4 8-10 8H1Zm0 11h30c0 5-4 8-10 8H1Z"/>
      <path d="M1 7h7v22H1z"/>
    </svg>
    {APP_NAME}
  </Link>
}
