import { auth } from "@clerk/nextjs/server"
import { prisma } from "@/server/db/prisma"
import { AuthError, customerSelect, syncCurrentCustomer } from "@/server/auth/customer"

export { AuthError }

// The Clerk session establishes identity. Shop data and roles use the local ID.
// Request is accepted for compatibility with the existing route handlers.
export async function getSession(request?: Pick<Request, "headers"> | null) {
  void request
  const { userId } = await auth()
  if (!userId) return null

  const user = await prisma.user.findUnique({
    where: { clerkUserId: userId },
    select: customerSelect,
  }) ?? await syncCurrentCustomer(userId)

  if (user.disabledAt) throw new AuthError("Account disabled", 403)
  return {
    userId: user.id,
    email: user.email,
    role: user.role,
    clerkUserId: userId,
    authProvider: "clerk" as const,
  }
}

export async function requireSession(
  request?: Pick<Request, "headers"> | null
) {
  const session = await getSession(request)
  if (!session) {
    throw new AuthError("Unauthorized", 401)
  }
  return session
}

/**
 * Enforces an authenticated ADMIN session for mutation routes.
 * Keeping this in one place prevents admin checks from drifting across files.
 */
export async function requireAdminSession(
  request?: Pick<Request, "headers"> | null
) {
  const session = await requireSession(request)
  if (session.role !== "ADMIN") {
    throw new AuthError("Forbidden", 403)
  }
  return session
}

/**
 * Returns true if the current request has a valid session.
 * Useful for conditional rendering in Server Components.
 */
export async function isAuthenticated(): Promise<boolean> {
  const session = await getSession()
  return session !== null
}

/**
 * Returns true if the session belongs to an ADMIN role.
 */
export async function isAdmin(): Promise<boolean> {
  const session = await getSession()
  return session?.role === "ADMIN"
}

/**
 * Extracts just the userId from the session.
 * Convenient shorthand for database queries.
 *
 * @example
 * const userId = await getSessionUserId()
 */
export async function getSessionUserId(): Promise<string | null> {
  const session = await getSession()
  return session?.userId ?? null
}

export function isAuthError(error: unknown): error is AuthError {
  return error instanceof AuthError
}
