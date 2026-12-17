import type { NextRequest } from "next/server"
import { clerkClient } from "@clerk/nextjs/server"
import { verifyWebhook } from "@clerk/nextjs/webhooks"
import { prisma } from "@/server/db/prisma"
import { AuthError, syncCustomer } from "@/server/auth/customer"

export async function POST(request: NextRequest) {
  if (!process.env.CLERK_WEBHOOK_SIGNING_SECRET) {
    return new Response("Webhook not configured", { status: 503 })
  }

  let event
  try {
    event = await verifyWebhook(request)
  } catch {
    return new Response("Invalid webhook", { status: 400 })
  }

  try {
    if (event.type === "user.deleted") {
      if (!event.data.id) return new Response("Missing user ID", { status: 400 })
      await prisma.user.updateMany({
        where: { clerkUserId: event.data.id, disabledAt: null },
        data: { disabledAt: new Date() },
      })
    } else if (event.type === "user.created" || event.type === "user.updated") {
      // Read the latest identity so a delayed event cannot roll back an email change.
      const clerk = await clerkClient()
      const user = await clerk.users.getUser(event.data.id)
      if (user.primaryEmailAddress?.verification?.status === "verified") {
        await syncCustomer(user)
      }
    }
    return new Response(null, { status: 204 })
  } catch (error) {
    // An event may arrive after the corresponding Clerk account was deleted.
    if (error && typeof error === "object" && "status" in error && error.status === 404) {
      return new Response(null, { status: 204 })
    }
    console.error("Clerk webhook failed", event.type, error instanceof Error ? error.name : "Unknown")
    return new Response("Customer sync failed", { status: error instanceof AuthError ? error.status : 503 })
  }
}
