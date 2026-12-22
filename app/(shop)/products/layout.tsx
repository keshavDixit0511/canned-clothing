import type { ReactNode } from "react"

export const metadata = {
  title: "Collection",
  description: "Browse ESTHETIQUE products by activity and join a product waitlist.",
  alternates: { canonical: "/products" },
}

export default function CollectionLayout({ children }: { children: ReactNode }) {
  return children
}
