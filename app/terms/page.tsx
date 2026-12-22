import Link from "next/link"

export const metadata = { title: "Waitlist terms", alternates: { canonical: "/terms" } }

export default function TermsPage() {
  return (
    <article className="mx-auto max-w-2xl space-y-5 px-6 py-16 leading-7 text-white/80">
      <h1 className="text-4xl font-semibold text-white">Waitlist terms</h1>
      <p>The ESTHETIQUE collection is a preview. Joining a product waitlist is free. It gives us permission to contact you about that design. Use only your own contact details.</p>
      <p>Prices, designs and launch dates may change. Joining does not reserve stock or guarantee availability. The preview takes no orders or payments.</p>
      <Link href="/privacy" className="text-emerald-300 underline">Read how we use your details</Link>
    </article>
  )
}
