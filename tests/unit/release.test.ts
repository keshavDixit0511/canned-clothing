import { describe, expect, it, vi } from "vitest"
import { releaseErrors } from "@/server/release"
import { publishedProducts } from "@/server/catalogue"

const settings = {
  RELEASE_TARGET: "production", NEXT_PUBLIC_APP_URL: "https://shop.example.test",
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: "pk_live_fixture", CLERK_SECRET_KEY: "sk_live_fixture",
  CLERK_WEBHOOK_SIGNING_SECRET: "whsec_fixture", NEXT_PUBLIC_SUPPORT_EMAIL: "store@example.test",
  NEXT_PUBLIC_STOREFRONT_MODE: "waitlist", WAITLIST_PRODUCT_SLUGS: "tee-1,tee-2",
  DATABASE_URL: "postgres://db.example.test/shop?sslmode=verify-full",
  RATE_LIMIT_SECRET: "x".repeat(32), TRUSTED_CLIENT_IP_HEADER: "x-client-ip",
}

describe("release guard", () => {
  it("accepts explicit hosted waitlist settings", () => {
    expect(releaseErrors(settings)).toEqual([])
    expect(releaseErrors({ NEXT_PUBLIC_APP_URL: "http://localhost:3000" }, true)).toContain("RELEASE_TARGET")
  })

  it.each([
    ["CLERK_SECRET_KEY", "sk_test_fixture"], ["WAITLIST_PRODUCT_SLUGS", ""],
    ["DATABASE_URL", "postgres://localhost/db"], ["NEXT_PUBLIC_APP_URL", "http://shop.example.test"],
    ["NEXT_PUBLIC_STOREFRONT_MODE", "razorpay_test"], ["TIN_REGISTRY_ENABLED", "true"],
    ["TRUSTED_CLIENT_IP_HEADER", ""], ["RATE_LIMIT_SECRET", ""], ["NEXT_PUBLIC_SUPPORT_EMAIL", ""],
  ])("rejects unsafe %s", (key, value) => {
    expect(releaseErrors({ ...settings, [key]: value })).toContain(key)
  })

  it("does not publish the demo catalogue by default on a host", () => {
    vi.stubEnv("RELEASE_TARGET", "staging")
    try { expect(publishedProducts()).toEqual({ slug: { in: [] } }) }
    finally { vi.unstubAllEnvs() }
  })
})
