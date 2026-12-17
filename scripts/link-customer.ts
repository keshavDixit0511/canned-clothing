import { createClerkClient } from "@clerk/nextjs/server"
import { PrismaClient } from "@prisma/client"
import { PrismaPg } from "@prisma/adapter-pg"
import { linkCustomer, LinkError } from "../server/auth/link-customer"

async function main() {
  const [customerId, clerkUserId, flag, ...extra] = process.argv.slice(2)
  if (!/^[a-zA-Z0-9_-]+$/.test(customerId ?? "") || !/^user_[a-zA-Z0-9_-]+$/.test(clerkUserId ?? "")
      || extra.length || (flag !== undefined && flag !== "--confirm-ownership")) {
    throw new LinkError("Usage: bun run customer:link SHOP_USER_ID CLERK_USER_ID [--confirm-ownership]")
  }
  const { DATABASE_URL, CLERK_SECRET_KEY } = process.env
  if (!DATABASE_URL || !CLERK_SECRET_KEY) throw new LinkError("Configure DATABASE_URL and CLERK_SECRET_KEY first.")
  const clerk = createClerkClient({ secretKey: CLERK_SECRET_KEY })
  const identity = await clerk.users.getUser(clerkUserId)
  if (identity.id !== clerkUserId) throw new LinkError("Unexpected Clerk ID.")
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: DATABASE_URL }) })
  try {
    await linkCustomer(db, customerId, identity, flag ? "ownership-confirmed" : "preview")
    console.log(flag
      ? "Customer linked. Ask the customer to sign in again."
      : "Eligible. No changes made. Verify ownership independently before repeating with --confirm-ownership.")
  } finally {
    await db.$disconnect()
  }
}

main().catch(error => {
  console.error(error instanceof LinkError ? error.message : "Link failed. Check the environment, IDs and current link status.")
  process.exitCode = 1
})
