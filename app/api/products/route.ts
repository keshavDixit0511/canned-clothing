import { publishedProducts, previewProduct } from "@/server/catalogue"
import { publicProduct, WAITLIST_ONLY } from "@/lib/commerce"
// app/api/products/route.ts

import { NextRequest, NextResponse } from "next/server"
import { Prisma }                    from "@prisma/client"
import { prisma }                    from "@/server/db/prisma"
import { requireAdminSession, isAuthError }       from "@/lib/auth"
import { createProductSchema } from "@/lib/validators"

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)

    const search = (searchParams.get("search") ?? "").trim().slice(0, 120)
    const activity = searchParams.get("activity") ?? ""
    const seedType = searchParams.get("seedType") ?? ""
    const sort     = searchParams.get("sort")     ?? "newest"
    const page = Number(searchParams.get("page") ?? "1")
    const limit = Number(searchParams.get("limit") ?? "20")
    if (!Number.isInteger(page) || page < 1 || page > 100000 ||
        !Number.isInteger(limit) || limit < 1 || limit > 100) {
      return NextResponse.json({ error: "Invalid page or limit" }, { status: 400 })
    }

    // Build where clause
    const where: Prisma.ProductWhereInput = publishedProducts()

    if (search.trim()) {
      where.OR = [
        { name:        { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
      ]
    }

    // Filter by activity (Daily Wear, Gym, Work, etc.)
    if (activity && activity !== "all") {
      where.activity = { equals: activity, mode: "insensitive" }
    }

    if (seedType && seedType !== "all") {
      where.seedType = { equals: seedType, mode: "insensitive" }
    }

    // Sort
    const orderBy: Prisma.ProductOrderByWithRelationInput =
      sort === "price_asc"  ? { price: "asc"  } :
      sort === "price_desc" ? { price: "desc" } :
      sort === "name_asc"   ? { name:  "asc"  } :
      { createdAt: "desc" }

    const products = await prisma.product.findMany({
      where,
      orderBy: [orderBy, { id: "asc" }],
      skip:    (page - 1) * limit,
      take:    limit + 1,
      include: {
        variants: !WAITLIST_ONLY,
        images: { orderBy: { order: "asc" } },
      },
    })

    return NextResponse.json(products.slice(0, limit).map(product => previewProduct(publicProduct(product))), {
      headers: { "X-Has-More": String(products.length > limit) },
    })
  } catch {
    return NextResponse.json({ error: "Failed to fetch products" }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAdminSession(req)
    const parsed = createProductSchema.safeParse(await req.json().catch(() => null))
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 })
    }
    const { images, ...fields } = parsed.data
    const product = await prisma.product.create({
      data: { ...fields, images: { create: images } },
      include: { images: { orderBy: { order: "asc" } } },
    })
    return NextResponse.json(product, { status: 201 })
  } catch (error) {
    if (isAuthError(error)) return NextResponse.json({ error: error.message }, { status: error.status })
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "Slug already exists" }, { status: 409 })
    }
    return NextResponse.json({ error: "Failed to create product" }, { status: 500 })
  }
}
