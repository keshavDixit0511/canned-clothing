import { publishedProducts } from "@/server/catalogue"
import type { MetadataRoute } from "next"
import { APP_URL } from "@/lib/constants"
import { prisma } from "@/server/db/prisma"

export const dynamic = "force-dynamic"

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const products = await prisma.product.findMany({ where: publishedProducts(), select: { slug: true, updatedAt: true } })
  return [
    ...["/", "/products", "/privacy", "/terms"].map(path => ({ url: new URL(path, APP_URL).href })),
    ...products.map(({ slug, updatedAt }) => ({
      url: new URL("/products/" + encodeURIComponent(slug), APP_URL).href,
      lastModified: updatedAt,
    })),
  ]
}
