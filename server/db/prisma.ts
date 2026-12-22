import { PrismaClient } from "@prisma/client"
import { PrismaPg } from "@prisma/adapter-pg"

declare global {
  var prisma: PrismaClient | undefined
}

// Share a pool across route bundles and hot reloads. A local PGlite server
// accepts a single connection, while hosted deployments can size their pool.
function createClient() {
  const max = Number(process.env.DATABASE_POOL_SIZE)
  const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL,
    max: Number.isSafeInteger(max) && max > 0 ? max : 10,
  })
  return new PrismaClient({ adapter })
}

export const prisma = globalThis.prisma ??= createClient()
