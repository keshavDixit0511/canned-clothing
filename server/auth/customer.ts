import { currentUser } from "@clerk/nextjs/server"
import { prisma } from "@/server/db/prisma"
import { getDisplayName } from "@/lib/profile"

export class AuthError extends Error {
  constructor(message: string, public status = 401) {
    super(message)
    this.name = "AuthError"
  }
}

export const customerSelect = {
  id: true, email: true, role: true, onboardingCompleted: true, disabledAt: true,
} as const

type Identity = Pick<NonNullable<Awaited<ReturnType<typeof currentUser>>>,
  "id" | "firstName" | "lastName" | "imageUrl" | "lastSignInAt"> & {
    primaryEmailAddress: { emailAddress: string, verification: { status: string } | null } | null
  }

// Called only with a server-authenticated Clerk user or a verified webhook.
// A matching email alone must never grant access to a previous customer's data.
export async function syncCustomer(identity: Identity) {
  const primary = identity.primaryEmailAddress
  if (!primary?.emailAddress || primary.verification?.status !== "verified") {
    throw new AuthError("Verify your primary email before continuing.", 403)
  }

  const email = primary.emailAddress.trim().toLowerCase()
  const clerkUserId = identity.id
  const conflict = new AuthError(
    "This email is linked to another customer record. Please contact support to recover it.", 409,
  )
  const owners = await prisma.user.findMany({
    where: { email: { equals: email, mode: "insensitive" } },
    select: { clerkUserId: true, disabledAt: true },
    take: 2,
  })
  const [owner] = owners
  if (owners.length > 1 || (owner && owner.clerkUserId !== clerkUserId)) throw conflict
  if (owner?.disabledAt) throw new AuthError("Account disabled", 403)

  const { firstName, lastName } = identity
  const fields = {
    email,
    image: identity.imageUrl || null,
    lastSignInAt: identity.lastSignInAt ? new Date(identity.lastSignInAt) : undefined,
  }

  try {
    // Upsert on one unique key so concurrent callback and webhook deliveries converge.
    // Delivery details, display name and permissions belong to the shop.
    const user = await prisma.user.upsert({
      where: { clerkUserId },
      create: {
        clerkUserId,
        ...fields,
        firstName,
        lastName,
        name: getDisplayName({ firstName, lastName, email }),
      },
      update: fields,
      select: customerSelect,
    })
    if (user.disabledAt) throw new AuthError("Account disabled", 403)
    return user
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
      throw conflict
    }
    throw error
  }
}

export async function syncCurrentCustomer(userId: string) {
  const identity = await currentUser()
  if (!identity || identity.id !== userId) throw new AuthError("Please sign in again.")
  return syncCustomer(identity)
}
