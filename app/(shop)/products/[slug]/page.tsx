import { WAITLIST_ONLY } from "@/lib/commerce"
import { BuyOptions } from "@/components/product/BuyOptions"
import { publishedProducts, previewProduct } from "@/server/catalogue"
import type { Metadata } from "next"
import { cache } from "react"
import Link from "next/link"
import { notFound } from "next/navigation"
import { prisma } from "@/server/db/prisma"
import { InterestForm } from "@/components/product/InterestForm"
import { ProductGallery } from "@/components/product/ProductGallery"

type Props = { params: Promise<{ slug: string }> }

const findProduct = cache(async (slug: string) => {
  const product = await prisma.product.findFirst({
    where: { AND: [{ slug }, publishedProducts()] },
    select: {
      availabilityStatus: true, variants: WAITLIST_ONLY ? false : { orderBy: { size: "asc" } },
      id: true, slug: true, name: true, price: true, description: true, activity: true, seedType: true,
      images: { orderBy: { order: "asc" }, select: { url: true, order: true } },
    },
  })
  return product ? previewProduct(product) : null
})

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await findProduct((await params).slug)
  if (!product) return { title: "Product unavailable", robots: { index: false }, alternates: { canonical: null } }
  const url = "/products/" + encodeURIComponent(product.slug)
  const description = product.description.slice(0, 155)
  return {
    title: product.name, description, alternates: { canonical: url },
    openGraph: { title: product.name, description, url, images: product.images.slice(0, 1).map(image => image.url) },
  }
}

export default async function ProductDetailPage({ params }: Props) {
  const product = await findProduct((await params).slug)
  if (!product) notFound()
  const buyable = !WAITLIST_ONLY && product.availabilityStatus === "IN_STOCK" && product.variants.some(v => v.stock > 0)
  const badge = WAITLIST_ONLY || product.availabilityStatus === "COMING_SOON" ? "Coming Soon"
    : buyable ? "Test checkout" : "Out of stock"
  return (
    <div className="store-width detail-page">
      <Link href="/products" className="store-link">← Collection</Link>
      <div className="detail-grid">
        <ProductGallery images={product.images} productName={product.name} seed={product.seedType} />
        <div>
          <div className="detail-meta">
            <span>{badge}</span>{product.activity} · {product.seedType} seeds
          </div>
          <h1 className="display-type">{product.name}</h1>
          <p className="detail-description">{product.description}</p>
          <p className="detail-price">
            {product.price.toLocaleString("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0 })}
            <span className="ml-3 text-sm font-normal text-white/65">{buyable ? "Plus 18% tax · Free delivery" : "Expected price"}</span>
          </p>
          {buyable ? <BuyOptions variants={product.variants} /> : <InterestForm key={product.id} productId={product.id} productName={product.name} />}
        </div>
      </div>
    </div>
  )
}
