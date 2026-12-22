import { describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"
import middleware from "@/proxy"

const { auth } = vi.hoisted(() => ({ auth: vi.fn() }))
vi.mock("@clerk/nextjs/server", () => ({
  clerkMiddleware: (handler: (auth: unknown, req: NextRequest) => Promise<Response>) =>
    (req: NextRequest) => handler(auth, req),
}))

async function visit(path: string, userId: string | null = null) {
  auth.mockResolvedValue({ userId })
  const req = new NextRequest("http://localhost" + path)
  req.cookies.set("token", "obsolete-cookie")
  const run = middleware as unknown as (req: NextRequest) => Promise<Response>
  return run(req)
}

describe("Clerk middleware", () => {
  it.each(["/checkout?step=1", "/cart"])("redirects %s to the collection during the waitlist", async path => {
    for (const id of [null, "user_1"]) {
      const response = await visit(path, id)
      expect(response.status).toBe(307)
      expect(new URL(response.headers.get("location")!).pathname).toBe("/products")
    }
  })
  it.each(["/scan/abc123", "/api/plant?qrCode=abc", "/login", "/register", "/api/webhooks/clerk"])(
    "leaves %s accessible without a session", async path => {
      expect((await visit(path)).status).toBe(200)
    })
  it.each(["/dashboard/plants", "/admin/customers", "/orders"])(
    "preserves the intended destination for %s and ignores legacy cookies", async path => {
      const response = await visit(path)
      expect(response.status).toBe(307)
      const target = new URL(response.headers.get("location")!)
      expect(target.pathname).toBe("/login")
      expect(target.searchParams.get("redirect")).toBe(path)
      expect((await visit(path, "user_1")).status).toBe(200)
    })
})
