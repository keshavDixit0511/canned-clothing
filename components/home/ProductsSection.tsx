import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { ProductCard } from "@/components/product/ProductCard"
import { publishedProducts, previewProduct } from "@/server/catalogue"
import { WAITLIST_ONLY } from "@/lib/commerce"
import { prisma } from "@/server/db/prisma"

export async function ProductsSection() {
  const products = await prisma.product.findMany({
    where: publishedProducts(),
    orderBy: [{ createdAt: "desc" }, { id: "asc" }], take: 3,
    select: {
      id: true, slug: true, name: true, activity: true, price: true, seedType: true, availabilityStatus: true,
      images: { orderBy: { order: "asc" }, select: { url: true } },
      variants: WAITLIST_ONLY ? false : { select: { stock: true } },
    },
  }).catch(() => null)
  return <section className="featured-section store-width" aria-labelledby="collection-title">
    <p className="store-kicker">Selected styles</p>
    <div className="section-heading">
      <h2 id="collection-title" className="display-type">The collection</h2>
      <Link className="store-link" href="/products">View all <ArrowRight size={18} aria-hidden="true"/></Link>
    </div>
    {products?.length ? <div className="product-grid featured-grid">
      {products.map(row => {
        const { variants, ...rest } = previewProduct(row)
        const stock = variants?.reduce((sum, item) => sum + item.stock, 0) ?? 0
        return <ProductCard key={row.id} product={{ ...rest, stock }} featured />
      })}
    </div> : <p className="py-8">{products ? "New styles are coming soon." : "Unable to load the preview. Try the full collection."}</p>}
  </section>
}
