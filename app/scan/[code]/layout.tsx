import type { ReactNode } from "react"

export const metadata = {
  title: "Tin garden",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
}

export default function ScanLayout({ children }: { children: ReactNode }) {
  return children
}
