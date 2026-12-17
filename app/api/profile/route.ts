import { NextResponse } from "next/server"
import { prisma } from "@/server/db/prisma"
import { requireSession, isAuthError } from "@/lib/auth"
import { getDisplayName, splitFullName } from "@/lib/profile"
import { profileUpdateSchema } from "@/lib/validators"

export const dynamic = "force-dynamic"

function noStoreJson(body: unknown, init?: ResponseInit) {
  const response = NextResponse.json(body, init)
  response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate")
  response.headers.set("Pragma", "no-cache")
  response.headers.set("Expires", "0")
  response.headers.set("Vary", "Cookie")
  return response
}

const profileFields = {
  id: true, name: true, firstName: true, lastName: true, email: true, image: true,
  role: true, gender: true, addressLine1: true, addressLine2: true, city: true,
  state: true, country: true, pincode: true, onboardingCompleted: true,
} as const

export async function GET(req: Request) {
  try {
    const session = await requireSession(req)
    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: profileFields,
    })
    if (!user) return noStoreJson({ error: "User not found" }, { status: 404 })
    return noStoreJson({ ...user, name: getDisplayName(user), authProvider: "clerk" })
  } catch (error) {
    if (isAuthError(error)) return noStoreJson({ error: error.message }, { status: error.status })
    return noStoreJson({ error: "Failed to fetch profile" }, { status: 500 })
  }
}

export async function PATCH(req: Request) {
  try {
    const payload = await requireSession(req)
    const body = await req.json()
    const parsed = profileUpdateSchema.safeParse(body)
    if (!parsed.success) {
      return noStoreJson({ error: parsed.error.issues[0].message }, { status: 400 })
    }
    const data = parsed.data

    const current = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: profileFields,
    })

    if (!current) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    const derivedName = data.name?.trim()
      || getDisplayName({
        firstName: data.firstName ?? current.firstName,
        lastName: data.lastName ?? current.lastName,
        email: current.email,
        fallback: current.name ?? "ESTHETIQUE User",
      })

    const hasOnboardingPayload =
      "onboardingCompleted" in data && data.onboardingCompleted === true

    if (hasOnboardingPayload) {
      const requiredFields = [
        data.firstName ?? current.firstName,
        data.lastName ?? current.lastName,
        data.gender ?? current.gender,
        data.addressLine1 ?? current.addressLine1,
        data.city ?? current.city,
        data.state ?? current.state,
        data.country ?? current.country,
        data.pincode ?? current.pincode,
      ]

      if (requiredFields.some((value) => !value || !String(value).trim())) {
        return NextResponse.json(
          { error: "Please complete all profile details before continuing" },
          { status: 400 }
        )
      }
    }

    const updated = await prisma.user.update({
      where: { id: payload.userId },
      data: {
        name: derivedName,
        firstName: data.firstName ?? current.firstName ?? splitFullName(derivedName).firstName,
        lastName: data.lastName ?? current.lastName ?? splitFullName(derivedName).lastName,
        gender: data.gender ?? current.gender,
        addressLine1: data.addressLine1 ?? current.addressLine1,
        addressLine2: data.addressLine2 ?? current.addressLine2,
        city: data.city ?? current.city,
        state: data.state ?? current.state,
        country: data.country ?? current.country,
        pincode: data.pincode ?? current.pincode,
        onboardingCompleted: hasOnboardingPayload
          ? true
          : current.onboardingCompleted,
      },
      select: profileFields,
    })

    return NextResponse.json({
      ...updated,
      authProvider: "clerk",
    })
  } catch (error) {
    if (isAuthError(error)) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }

    return NextResponse.json({ error: "Failed to update profile" }, { status: 500 })
  }
}
