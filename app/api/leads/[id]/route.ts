import { NextResponse } from "next/server"
import { prisma } from "@/server/db/prisma"
import { requireAdminSession, isAuthError } from "@/lib/auth"
import { updateProductInterestLeadSchema } from "@/lib/validators"

type Params = { params: Promise<{ id: string }> }

export const dynamic = "force-dynamic"

export async function GET(_req: Request, { params }: Params) {
  try {
    await requireAdminSession(_req)
    const { id } = await params

    const lead = await prisma.productInterestLead.findUnique({
      where: { id },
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

    if (!lead) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 })
    }

    return NextResponse.json(lead, { headers: { "Cache-Control": "private, no-store" } })
  } catch (error) {
    if (isAuthError(error)) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }

    return NextResponse.json({ error: "Failed to fetch lead" }, { status: 500 })
  }
}

export async function PATCH(req: Request, { params }: Params) {
  try {
    await requireAdminSession(req)
    const { id } = await params
    const parsed = updateProductInterestLeadSchema.safeParse(await req.json().catch(() => null))
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 })
    const data = parsed.data

    const existing = await prisma.productInterestLead.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 })
    }

    const lead = await prisma.productInterestLead.update({
      where: { id },
      data: {
        status: data.status,
        adminNotes: data.adminNotes === undefined ? undefined : data.adminNotes.trim() || null,
      },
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

    return NextResponse.json(lead, { headers: { "Cache-Control": "private, no-store" } })
  } catch (error) {
    if (isAuthError(error)) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }

    return NextResponse.json({ error: "Failed to update lead" }, { status: 500 })
  }
}

export async function DELETE(req: Request, { params }: Params) {
  try {
    await requireAdminSession(req)
    const { id } = await params
    const result = await prisma.productInterestLead.deleteMany({ where: { id } })
    if (!result.count) return NextResponse.json({ error: "Lead not found" }, { status: 404 })
    return new Response(null, { status: 204 })
  } catch (error) {
    if (isAuthError(error)) return NextResponse.json({ error: error.message }, { status: error.status })
    return NextResponse.json({ error: "Failed to remove entry" }, { status: 500 })
  }
}
