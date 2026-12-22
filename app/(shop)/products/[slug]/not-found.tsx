import Link from "next/link"

export default function MissingShirt() {
  return (
    <section className="mx-auto max-w-xl px-5 py-28 text-center">
      <h1 className="mb-5 text-3xl font-semibold">This product is no longer listed</h1>
      <Link className="text-emerald-300 underline" href="/products">Browse the current collection</Link>
    </section>
  )
}
