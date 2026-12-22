import { createHash } from "node:crypto"
import { prisma } from "@/server/db/prisma"
import { addGrowthLogSchema } from "@/lib/validators"
import { requireSession, isAuthError } from "@/lib/auth"
import { apiError, apiSuccess } from "@/lib/api-response"
import { LOG_POINTS } from "@/lib/plant-progress"

export async function POST(req: Request) {
  try {
    const { userId } = await requireSession(req)
    const data = addGrowthLogSchema.safeParse(await req.json())
    if (!data.success) return apiError(data.error.issues[0].message, 400)
    const { plantId, image } = data.data
    const note = data.data.note || null
    const plant = await prisma.plant.findFirst({ where: { id: plantId, userId } })
    if (!plant) return apiError("Plant not found", 404, "PLANT_NOT_FOUND")

    // Both log routes share this key. Retries and identical daily entries award once.
    const day = new Date().toISOString().slice(0, 10)
    const id = createHash("sha256").update(JSON.stringify([plantId, userId, day, note, image])).digest("hex")
    const log = await prisma.$transaction(async tx => {
      const created = await tx.growthLog.create({
        data: { id, plantId, userId, note, image: image ?? null },
      })
      await tx.leaderboard.upsert({
        where: { userId }, update: { points: { increment: LOG_POINTS } }, create: { userId, points: LOG_POINTS },
      })
      return created
    })
    return apiSuccess(log, { status: 201 })
  } catch (error) {
    if (isAuthError(error)) return apiError(error.message, error.status, "UNAUTHORIZED")
    if (error instanceof SyntaxError) return apiError("Invalid request", 400)
    if (error instanceof Object && "code" in error && error.code === "P2002") {
      return apiError("This entry was already saved today.", 409, "DUPLICATE_LOG")
    }
    return apiError("Could not save growth entry.", 503)
  }
}
