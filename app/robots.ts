import type { MetadataRoute } from "next"
import { APP_URL } from "@/lib/constants"

export default function robots(): MetadataRoute.Robots {
  if (process.env.RELEASE_TARGET !== "production") return { rules: { userAgent: "*", disallow: "/" } }
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/api/", "/dashboard", "/orders", "/cart", "/checkout", "/scan/", "/onboarding", "/callback"],
    },
    sitemap: new URL("/sitemap.xml", APP_URL).href,
  }
}
