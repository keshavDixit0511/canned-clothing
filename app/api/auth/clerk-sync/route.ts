import { auth } from "@clerk/nextjs/server"
import { AuthError, syncCurrentCustomer } from "@/server/auth/customer"

export async function POST() {
  try {
    const { userId } = await auth()
    if (!userId) throw new AuthError("Please sign in again.")
    const user = await syncCurrentCustomer(userId)
    return Response.json({ needsOnboarding: !user.onboardingCompleted })
  } catch (error) {
    if (error instanceof AuthError) {
      return Response.json({ error: error.message }, { status: error.status })
    }
    console.error("Customer synchronization failed", error instanceof Error ? error.name : "Unknown")
    return Response.json({ error: "We couldn't load your account. Please try again." }, { status: 503 })
  }
}
