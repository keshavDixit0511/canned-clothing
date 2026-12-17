import type { PrismaClient } from "@prisma/client"
import type { User } from "@clerk/nextjs/server"

type ClerkIdentity = Pick<User, "id" | "banned" | "locked" | "externalId"> & {
  primaryEmailAddress: {
    emailAddress: string
    verification: { status: string } | null
  } | null
}

export class LinkError extends Error {}

// Operator-only recovery. The caller must independently confirm ownership
// before applying a link. Never call this from a session or webhook.
export async function linkCustomer(
  db: PrismaClient,
  customerId: string,
  identity: ClerkIdentity,
  mode: "preview" | "ownership-confirmed" = "preview",
) {
  const primary = identity.primaryEmailAddress
  if (!primary?.emailAddress.trim() || primary.verification?.status !== "verified"
      || identity.banned || identity.locked || !identity.id) {
    throw new LinkError("A verified, active Clerk account is required.")
  }
  if (identity.externalId && identity.externalId !== customerId) {
    throw new LinkError("Clerk already references another external ID.")
  }

  const email = primary.emailAddress.trim()
  async function checkAndLink(tx: Pick<PrismaClient, "user">) {
    const candidates = await tx.user.findMany({
      where: { OR: [
        { email: { equals: email, mode: "insensitive" } },
        { clerkUserId: identity.id },
      ] },
      select: { id: true, email: true, role: true, disabledAt: true, clerkUserId: true },
      take: 2,
    })
    const customer = candidates[0]
    if (candidates.length !== 1 || customer.id !== customerId || customer.role !== "USER"
        || customer.disabledAt || customer.clerkUserId !== null) {
      throw new LinkError("Expected one active, unlinked customer with the same email and an unused Clerk ID.")
    }
    if (mode !== "ownership-confirmed") return

    const result = await tx.user.updateMany({
      where: { id: customerId, email: customer.email, clerkUserId: null, role: "USER", disabledAt: null },
      data: { clerkUserId: identity.id },
    })
    if (result.count !== 1) throw new LinkError("Account changed during review. Check both IDs again.")
  }

  // Preview runs a single read. Allow for a sleeping Neon compute to wake up
  // before starting the short transaction that checks and writes the link.
  if (mode === "preview") return checkAndLink(db)
  return db.$transaction(checkAndLink, {
    isolationLevel: "Serializable", maxWait: 20000, timeout: 10000,
  })
}
