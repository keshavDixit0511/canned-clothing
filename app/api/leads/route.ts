import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/server/db/prisma"
import { requireAdminSession, isAuthError } from "@/lib/auth"
import { createProductInterestLeadSchema } from "@/lib/validators"
import { LEAD_STATUSES } from "@/lib/commerce"

import { limitInterest, recordInterest } from "@/server/waitlist"

export const dynamic = "force-dynamic"

export async function GET(req: NextRequest) {
  try {
    await requireAdminSession(req)

    const { searchParams } = new URL(req.url)
    const status = searchParams.get("status")
    const productId = searchParams.get("productId")

    const where: {
      status?: (typeof LEAD_STATUSES)[number]
      productId?: string
    } = {}

    if (status && LEAD_STATUSES.includes(status as (typeof LEAD_STATUSES)[number])) {
      where.status = status as (typeof LEAD_STATUSES)[number]
    }

    if (productId) {
      where.productId = productId
    }

    const page = Math.max(1, Math.min(100000, Math.trunc(Number(searchParams.get("page")) || 1)))
    const leads = await prisma.productInterestLead.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      skip: (page - 1) * 25, take: 26,
      include: {
        product: {
          select: {
            id: true,
            name: true,
            slug: true,
            availabilityStatus: true,
          },
        },
      },
    })

    return NextResponse.json(leads.slice(0, 25), {
      headers: { "Cache-Control": "private, no-store", "X-Has-More": String(leads.length > 25) },
    })
  } catch (error) {
    if (isAuthError(error)) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }

    return NextResponse.json({ error: "Failed to fetch leads" }, { status: 500 })
  }
}

export async function POST(req: Request) {
  const retry = await limitInterest(req).catch(() => null)
  if (retry === null) {
    console.error("Waitlist request limit unavailable")
    return NextResponse.json({ error: "Please try again in a minute." }, { status: 503 })
  }
  if (retry) return NextResponse.json(
    { error: "Too many attempts. Try again in a minute." },
    { status: 429, headers: { "Retry-After": String(retry) } },
  )
  if (req.headers.get("sec-fetch-site") === "cross-site" ||
      req.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
    return NextResponse.json({ error: "Submit using the product form." }, { status: 400 })
  }
  if (Number(req.headers.get("content-length")) > 16384) {
    return NextResponse.json({ error: "Form too large" }, { status: 413 })
  }

  const body = await req.json().catch(() => null)
  const accepted = () => NextResponse.json({ message: "Interest received" }, { status: 201 })
  if (body?.website) return accepted()
  const parsed = createProductInterestLeadSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 })
  }
  try {
    if (!await recordInterest(parsed.data)) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 })
    }
    return accepted()
  } catch {
    return NextResponse.json({ error: "Could not save your interest. Please retry." }, { status: 503 })
  }
}
