import { randomBytes } from "node:crypto"
import { z } from "zod"
import { prisma } from "@/server/db/prisma"
import { REGISTRATION_POINTS } from "@/lib/plant-progress"

export function registryEnabled() {
  return process.env.TIN_REGISTRY_ENABLED === "true"
}

const serial = z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9_-]{2,63}$/, "Enter a unique tin serial using letters, numbers, hyphens or underscores.")
export const tinAction = z.discriminatedUnion("action", [
  z.object({ action: z.literal("issue"), serial, productId: z.string().min(1).max(128) }),
  z.object({ action: z.enum(["replace", "revoke"]), serial, code: z.string().min(1).max(128) }),
])

export async function manageTin(input: z.infer<typeof tinAction>) {
  const code = randomBytes(24).toString("hex")
  if (input.action === "issue") {
    const product = await prisma.product.findUnique({
      where: { id: input.productId }, select: { id: true, seedType: true },
    })
    if (!product?.seedType.trim()) return false
    await prisma.issuedTin.create({ data: {
      serial: input.serial, code, productId: product.id, seedType: product.seedType,
    } })
    return true
  }
  const result = await prisma.issuedTin.updateMany({
    where: { serial: input.serial, code: input.code, claimedAt: null, revokedAt: null },
    data: input.action === "replace" ? { code, issuedAt: new Date() } : { revokedAt: new Date() },
  })
  return result.count === 1
}

export function claimTin(qrCode: string, userId: string) {
  return prisma.$transaction(async tx => {
    // A claim, revocation and label replacement all compete for the same unclaimed row.
    const claimed = await tx.issuedTin.updateMany({
      where: { code: qrCode, claimedAt: null, revokedAt: null }, data: { claimedAt: new Date() },
    })
    if (!claimed.count) return null
    const tin = await tx.issuedTin.findUniqueOrThrow({ where: { code: qrCode } })
    const plant = await tx.plant.create({
      data: { userId, productId: tin.productId, seedType: tin.seedType, qrCode, stage: "SEEDED" },
      include: { product: true },
    })
    await tx.leaderboard.upsert({
      where: { userId }, update: { points: { increment: REGISTRATION_POINTS } },
      create: { userId, points: REGISTRATION_POINTS },
    })
    return { ...plant, growthLogs: [], reminders: [] }
  })
}
