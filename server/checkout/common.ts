import { z } from "zod"
import { isAuthError } from "@/lib/auth"
import { WAITLIST_ONLY } from "@/lib/commerce"
import type { Prisma } from "@prisma/client"
import { prisma } from "@/server/db/prisma"

export class CheckoutError extends Error {
  constructor(message: string, public status = 409) { super(message) }
}

export async function checkoutRoute(run: () => Promise<Response>) {
  if (WAITLIST_ONLY) return Response.json({ error: "Purchases are not open yet." }, { status: 403 })
  try {
    return await run()
  } catch (error) {
    if (isAuthError(error) || error instanceof CheckoutError) {
      return Response.json({ error: error.message }, { status: error.status })
    }
    if (error instanceof z.ZodError || error instanceof SyntaxError) {
      return Response.json({ error: error instanceof z.ZodError ? error.issues[0].message : "Invalid request" }, { status: 400 })
    }
    if (error instanceof Object && "code" in error && ["P2002", "P2034"].includes(String(error.code))) {
      return Response.json({ error: "This record changed. Refresh and try again." }, { status: 409 })
    }
    console.error("Checkout request failed", error instanceof Error ? error.name : "Unknown")
    return Response.json({ error: "Unable to confirm the result. Check your orders before retrying." }, { status: 503 })
  }
}

export type Tx = Prisma.TransactionClient

export async function atomic<T>(run: (tx: Tx) => Promise<T>) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await prisma.$transaction(run, { isolationLevel: "Serializable", maxWait: 15000, timeout: 15000 })
    } catch (error) {
      if (attempt >= 2 || !(error instanceof Object && "code" in error && ["P2034", "P2002"].includes(String(error.code)))) throw error
    }
  }
}
