"use client"

import Link from "next/link"

export default function CatalogueError({ reset }: { reset: () => void }) {
  return (
    <section role="alert" className="mx-auto max-w-xl px-5 py-28 text-center">
      <h1 className="mb-5 text-3xl font-semibold">We couldn’t load this page</h1>
      <button className="rounded-xl bg-emerald-400 px-5 py-3 text-black" onClick={reset}>Try again</button>
      <Link className="ml-5 text-emerald-300 underline" href="/products">View all products</Link>
    </section>
  )
}
