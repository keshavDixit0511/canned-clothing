import { publishedProducts, previewProduct } from "@/server/catalogue"
import { publicProduct, WAITLIST_ONLY } from "@/lib/commerce"
// app/api/products/[slug]/route.ts

import { NextResponse } from "next/server"
import { prisma } from "@/server/db/prisma"
import { requireAdminSession, isAuthError } from "@/lib/auth"
import { updateProductSchema } from "@/lib/validators"

type Params = { params: Promise<{ slug: string }> }

// ─── GET /api/products/[slug] ─────────────────────────────────────────────────

export async function GET(_req: Request, { params }: Params) {
  try {
    const { slug } = await params
    const product = await prisma.product.findFirst({
      where: { AND: [{ slug }, publishedProducts()] },
      include: {
        variants: !WAITLIST_ONLY,
        images: { orderBy: { order: "asc" } },
      },
    })

    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 })
    }

    return NextResponse.json(previewProduct(publicProduct(product)))
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch product" },
      { status: 500 }
    )
  }
}

// ─── PATCH /api/products/[slug] ───────────────────────────────────────────────

export async function PATCH(req: Request, { params }: Params) {
  try {
    // Product mutations stay admin-only even if the frontend later adds
    // a separate admin console or management workflow.
    await requireAdminSession(req)

    const { slug } = await params
    const parsed = updateProductSchema.safeParse(await req.json().catch(() => null))
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 })
    }
    const { images, ...rest } = parsed.data

    const product = await prisma.product.update({
      where: { slug },
      data: {
        ...rest,
        ...(images
          ? {
              // Prisma expects relation writes in nested form, so we replace
              // the image list atomically instead of passing raw arrays through.
              images: {
                deleteMany: {},
                create: images.map((image, index) => ({
                  url: image.url,
                  order: image.order ?? index,
                })),
              },
            }
          : {}),
      },
      include: { images: { orderBy: { order: "asc" } } },
    })

    return NextResponse.json(product)
  } catch (error) {
    if (isAuthError(error)) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }

    if (error instanceof Object && "code" in error && error.code === "P2002") {
      return NextResponse.json({ error: "Slug already exists" }, { status: 409 })
    }
    return NextResponse.json(
      { error: "Failed to update product" },
      { status: 500 }
    )
  }
}

// ─── DELETE /api/products/[slug] ──────────────────────────────────────────────

export async function DELETE(_req: Request, { params }: Params) {
  try {
    // Deleting catalog items is destructive, so we require an admin session
    // on the server regardless of which UI initiates the request.
    await requireAdminSession(_req)

    const { slug } = await params
    // Never cascade a catalogue deletion into a customer's interest history.
    const deleted = await prisma.product.deleteMany({
      where: { slug, interestLeads: { none: {} } },
    })
    if (!deleted.count) {
      return NextResponse.json({ error: "Product missing or protected by waitlist entries." }, { status: 409 })
    }
    return NextResponse.json({ message: "Product deleted" })
  } catch (error) {
    if (isAuthError(error)) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }

    if (error instanceof Object && "code" in error && error.code === "P2003") {
      return NextResponse.json({ error: "Product is linked to inventory, issued tins or customer records." }, { status: 409 })
    }
    return NextResponse.json(
      { error: "Failed to delete product" },
      { status: 500 }
    )
  }
}
