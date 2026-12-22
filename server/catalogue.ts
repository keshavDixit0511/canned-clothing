import type { Prisma } from "@prisma/client"

// Production builds require explicit publication. A configured list
// limits public reads and submissions without removing products or leads.
export function publishedProducts(): Prisma.ProductWhereInput {
  const configured = process.env.WAITLIST_PRODUCT_SLUGS?.trim()
  if (!configured) return process.env.NODE_ENV === "production" || process.env.RELEASE_TARGET ? { slug: { in: [] } } : {}
  const slugs = configured.split(",").map(value => value.trim()).filter(Boolean)
  return { slug: { in: slugs } }
}

export function previewProduct<T extends { name: string, images: { url: string }[] }>(product: T) {
  return {
    ...product,
    name: product.name.replace(/^DK\s+/i, ""),
    // The seed illustrations have the old monogram. Only show actual uploads.
    images: product.images.filter(image => !/^\/products\/(tee|jogger|hoodie|tin)\.svg$/.test(image.url)),
  }
}
