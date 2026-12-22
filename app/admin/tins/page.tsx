import { redirect } from "next/navigation"
import Link from "next/link"
import { requireAdminPage } from "@/server/auth/admin"
import { registryEnabled } from "@/server/tins"
import { prisma } from "@/server/db/prisma"
import { APP_URL } from "@/lib/constants"
import { TinManager } from "@/components/admin/TinManager"

export const dynamic = "force-dynamic"

export default async function TinsPage({ searchParams }: {
  searchParams: Promise<{ page?: string, serial?: string }>
}) {
  await requireAdminPage()
  if (!registryEnabled()) redirect("/admin")
  const params = await searchParams
  const serial = typeof params.serial === "string" ? params.serial.trim().toUpperCase().slice(0, 64) : ""
  const page = Math.min(100000, Math.max(1, Math.floor(Number(params.page)) || 1))
  const origin = new URL(APP_URL).origin
  const [products, tins] = await Promise.all([
    prisma.product.findMany({ select: { id: true, name: true, seedType: true }, orderBy: { name: "asc" } }),
    prisma.issuedTin.findMany({
      where: { serial: { contains: serial } }, take: 21, skip: (page - 1) * 20,
      include: { product: { select: { name: true } } }, orderBy: [{ issuedAt: "desc" }, { serial: "asc" }],
    }),
  ])
  const prefix = "/admin/tins?serial=" + encodeURIComponent(serial) + "&page="
  return <div className="space-y-6">
    <h1 className="text-3xl font-bold">Tin labels</h1>
    <p>Each tin needs its own serial. Place the QR label inside the sealed tin. Anyone with the code can claim it first.</p>
    <p className="text-amber-200">Label origin · {origin}. Verify this address on a phone before printing a batch.</p>
    <TinManager products={products} origin={origin} tins={tins.slice(0, 20).map(tin => ({
      serial: tin.serial, name: tin.product.name, seedType: tin.seedType,
      status: tin.claimedAt ? "Claimed" : tin.revokedAt ? "Revoked" : "Ready",
      code: tin.claimedAt || tin.revokedAt ? null : tin.code,
    }))} serial={serial} />
    <div className="flex gap-5">
      {page > 1 && <Link href={prefix + (page - 1)}>← Previous</Link>}
      {tins.length > 20 && <Link href={prefix + (page + 1)}>Next →</Link>}
    </div>
  </div>
}
