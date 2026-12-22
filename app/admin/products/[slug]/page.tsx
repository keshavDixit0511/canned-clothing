import { WAITLIST_ONLY } from "@/lib/commerce"
import { Variants } from "@/components/admin/Variants"
import { requireAdminPage } from "@/server/auth/admin"
import { notFound } from "next/navigation"
import { prisma } from "@/server/db/prisma"
import { Card } from "@/components/ui/Card"
import { ProductEditForm } from "@/components/admin/ProductEditForm"

export const dynamic = "force-dynamic"

type Params = { params: Promise<{ slug: string }> }

export default async function AdminProductEditPage({ params }: Params) {
  await requireAdminPage()
  const { slug } = await params
  const product = await prisma.product.findUnique({
    where: { slug },
    include: {
      variants: !WAITLIST_ONLY,
      images: { orderBy: { order: "asc" } },
    },
  })

  if (!product) {
    notFound()
  }

  return (
    <>
    <Card variant="elevated">
      <ProductEditForm product={product} />
    </Card>
    {!WAITLIST_ONLY && <Variants productId={product.id} variants={product.variants} />}
    </>
  )
}
