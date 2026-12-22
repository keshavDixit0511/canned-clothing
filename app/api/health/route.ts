import { prisma } from "@/server/db/prisma"

export const dynamic = "force-dynamic"

// Never return database errors, version information, or customer data.
export async function GET() {
  let ready = false
  try {
    await prisma.$queryRaw`SELECT "clerkUserId" FROM "User" LIMIT 0`
    await prisma.$queryRaw`SELECT "availabilityStatus" FROM "Product" LIMIT 0`
    await prisma.$queryRaw`SELECT "productId" FROM "ProductInterestLead" LIMIT 0`
    await prisma.$queryRaw`SELECT "expiresAt" FROM "WaitlistLimit" LIMIT 0`
    ready = true
  } catch {
    console.error("Waitlist readiness check failed")
  }
  return Response.json({ ready }, { status: ready ? 200 : 503, headers: { "Cache-Control": "no-store" } })
}
