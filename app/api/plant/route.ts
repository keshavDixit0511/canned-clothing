import { registryEnabled } from "@/server/tins"
// app/api/plant/route.ts

import { NextResponse } from "next/server"
import { prisma } from "@/server/db/prisma"
import { getSession, requireSession, isAuthError } from "@/lib/auth"
import { qrCodeSchema, updatePlantStageSchema } from "@/lib/validators"
import { apiError } from "@/lib/api-response"
import { isForwardStageTransition, getStageRewardPoints } from "@/lib/plant-progress"

function privateResponse(data: unknown) {
  return NextResponse.json(data, { headers: { "Cache-Control": "private, no-store", Vary: "Cookie, Authorization" } })
}

// ── GET /api/plant ────────────────────────────────────────────────────────────
// GET /api/plant           → Plant[]  (all user plants)
// GET /api/plant?qrCode=x  → { plant, isOwner }

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const qrCodeParam = searchParams.get("qrCode")

    if (qrCodeParam !== null) {
      const session = await getSession(req)
      const parsed = qrCodeSchema.safeParse(qrCodeParam)
      if (!parsed.success) return apiError("Invalid QR code", 400)
      const qrCode = parsed.data
      const plant = await prisma.plant.findUnique({
        where: { qrCode },
        select: {
          userId: true, seedType: true, stage: true,
          product: { select: { name: true } },
        },
      })

      if (!plant) {
        if (!registryEnabled()) return apiError("Tin registration is currently unavailable.", 503)
        const tin = await prisma.issuedTin.findUnique({
          where: { code: qrCode, revokedAt: null, claimedAt: null },
          select: { seedType: true, product: { select: { name: true } } },
        })
        if (!tin) return apiError("This label is not active. Check the code or contact support.", 404, "TIN_NOT_FOUND")
        return privateResponse({ plant: null, isOwner: false, tin })
      }

      if (!session || plant.userId !== session.userId) {
        const { seedType, stage, product } = plant
        return privateResponse({ isOwner: false, plant: { seedType, stage, product: product && { name: product.name } } })
      }

      const fullPlant = await prisma.plant.findUnique({
        where: { qrCode, userId: session.userId },
        include: {
          product: true,
          growthLogs: { orderBy: { createdAt: "desc" } },
          reminders:  { orderBy: { time: "asc" } },
        },
      })

      if (!fullPlant) {
        return apiError("Plant not found", 404, "PLANT_NOT_FOUND")
      }

      return privateResponse({ plant: fullPlant, isOwner: true })
    }

    const payload = await requireSession(req)

    const plants = await prisma.plant.findMany({
      where:   { userId: payload.userId },
      include: {
        product:   true,
        growthLogs: { orderBy: { createdAt: "desc" } },
      },
      orderBy: { createdAt: "desc" },
    })

    return privateResponse(plants)
  } catch (error) {
    if (isAuthError(error)) {
      return apiError(error.message, error.status, "UNAUTHORIZED")
    }

    return apiError(
      "Failed to fetch plants",
      500,
      "PLANTS_FETCH_FAILED"
    )
  }
}

// ── PATCH /api/plant ──────────────────────────────────────────────────────────
// Body: { plantId: string, stage: PlantStage }
// Awards leaderboard points on stage progression

export async function PATCH(req: Request) {
  try {
    const payload = await requireSession(req)
    const parsed = updatePlantStageSchema.safeParse(await req.json())
    if (!parsed.success) return apiError("Invalid plant or stage", 400, "INVALID_STAGE_UPDATE")
    const { plantId, stage: nextStage } = parsed.data

    const plant = await prisma.plant.findUnique({ where: { id: plantId } })
    if (!plant) {
      return apiError("Plant not found", 404, "PLANT_NOT_FOUND")
    }
    if (plant.userId !== payload.userId) {
      return apiError("Forbidden", 403, "FORBIDDEN")
    }

    if (!isForwardStageTransition(plant.stage, nextStage)) {
      return apiError(
        "Plant stage can only move forward one step",
        409,
        "INVALID_STAGE_TRANSITION"
      )
    }

    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.plant.updateMany({
        where: {
          id: plantId,
          userId: payload.userId,
          stage: plant.stage,
        },
        data: { stage: nextStage },
      })

      if (result.count !== 1) {
        return null
      }

      const points = getStageRewardPoints(nextStage)
      if (points > 0) {
        await tx.leaderboard.upsert({
          where:  { userId: payload.userId },
          update: { points: { increment: points } },
          create: { userId: payload.userId, points },
        })
      }

      const current = await tx.plant.findUnique({
        where: { id: plantId, userId: payload.userId }, include: { product: true },
      })
      if (!current) return null
      const growthLogs = await tx.growthLog.findMany({
        where: { plantId, userId: payload.userId }, orderBy: { createdAt: "desc" },
      })
      return { ...current, growthLogs }
    })

    if (!updated) {
      return apiError(
        "Plant stage was updated already",
        409,
        "STALE_STAGE_UPDATE"
      )
    }

    return NextResponse.json(updated)
  } catch (error) {
    if (isAuthError(error)) {
      return apiError(error.message, error.status, "UNAUTHORIZED")
    }

    if (error instanceof SyntaxError) return apiError("Invalid request", 400)
    return apiError(
      "Failed to update stage",
      500,
      "PLANT_STAGE_UPDATE_FAILED"
    )
  }
}
