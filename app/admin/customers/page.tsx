import Link from "next/link"
import { requireAdminPage } from "@/server/auth/admin"
import { prisma } from "@/server/db/prisma"

const formatDate = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" })

export default async function CustomersPage({ searchParams }: {
  searchParams: Promise<{ page?: string }>
}) {
  await requireAdminPage()
  const page = Math.max(1, Math.min(100000, Math.trunc(Number((await searchParams).page) || 1)))
  const rows = await prisma.user.findMany({
    where: { role: "USER" },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * 25, take: 26,
    select: {
      name: true, email: true, createdAt: true, lastSignInAt: true, disabledAt: true,
      clerkUserId: true, onboardingCompleted: true,
      _count: { select: { orders: true, plants: true } },
    },
  })

  return (
    <section className="rounded-3xl border border-white/10 bg-white/5 p-5">
      <h2 className="mb-5 text-2xl font-semibold">Customers</h2>
      <div className="overflow-x-auto">
        <table className="w-full whitespace-nowrap text-left text-sm">
          <thead className="text-emerald-300">
            <tr>{["Customer", "Status", "Joined", "Last sign-in", "Orders", "Plants"].map(label =>
              <th key={label} className="pr-6 pb-3">{label}</th>)}</tr>
          </thead>
          <tbody>{rows.slice(0, 25).map(user => (
            <tr className="border-t border-white/10 text-white/80" key={user.email}>
              <td className="py-4 pr-6">{user.name || "Customer"}<div className="text-white/60">{user.email}</div></td>
              <td className="pr-6">{user.disabledAt ? "Disabled" : !user.clerkUserId ? "Unlinked" : user.onboardingCompleted ? "Active" : "Profile pending"}</td>
              <td className="pr-6">{formatDate.format(user.createdAt)}</td>
              <td className="pr-6">{user.lastSignInAt ? formatDate.format(user.lastSignInAt) : "—"}</td>
              <td>{user._count.orders}</td><td>{user._count.plants}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      {!rows.length && <p className="py-5 text-white/70">No customers on this page.</p>}
      <nav className="mt-5 flex gap-5 text-emerald-300" aria-label="Customer pages">
        {page > 1 && <Link href={`?page=${page - 1}`}>Previous</Link>}
        {rows.length > 25 && <Link href={`?page=${page + 1}`}>Next</Link>}
      </nav>
    </section>
  )
}
