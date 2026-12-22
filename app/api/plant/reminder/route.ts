import { createHash } from "node:crypto"
import { prisma } from "@/server/db/prisma"
import { createReminderSchema } from "@/lib/validators"
import { requireSession, isAuthError } from "@/lib/auth"
import { apiError, apiSuccess } from "@/lib/api-response"

export async function POST(req: Request) {
  try {
    const payload = await requireSession(req)
    const body = await req.json()
    const parsed = createReminderSchema.safeParse(body)
    if (!parsed.success) return apiError(parsed.error.issues[0].message, 400)
    const data = parsed.data
    const reminderTime = new Date(data.time)

    const plant = await prisma.plant.findFirst({
      where: { id: data.plantId, userId: payload.userId },
    })

    if (!plant) {
      return apiError("Plant not found", 404, "PLANT_NOT_FOUND")
    }

    const duplicate = await prisma.reminder.findFirst({
      where: {
        userId: payload.userId,
        plantId: data.plantId,
        time: reminderTime,
      },
    })

    if (duplicate) {
      return apiError(
        "You already have a reminder set for this time",
        409,
        "REMINDER_ALREADY_EXISTS"
      )
    }

    const reminder = await prisma.reminder.create({
      data: {
        id: createHash("sha256").update(JSON.stringify([payload.userId, data.plantId, reminderTime])).digest("hex"),
        userId: payload.userId,
        plantId: data.plantId,
        time: reminderTime,
      },
      include: {
        plant: {
          select: { id: true, seedType: true, stage: true, qrCode: true },
        },
      },
    })

    return apiSuccess(reminder, { status: 201 })
  } catch (error: unknown) {
    if (isAuthError(error)) {
      return apiError(error.message, error.status, "UNAUTHORIZED")
    }

    if (error instanceof SyntaxError) return apiError("Invalid request", 400)
    if (error instanceof Object && "code" in error && error.code === "P2002") {
      return apiError("A reminder already exists at this time.", 409, "REMINDER_ALREADY_EXISTS")
    }
    return apiError(
      "Failed to set reminder",
      503,
      "REMINDER_CREATE_FAILED"
    )
  }
}

export async function GET(req: Request) {
  try {
    const payload = await requireSession(req)

    const reminders = await prisma.reminder.findMany({
      where: { userId: payload.userId, plant: { userId: payload.userId } },
      include: {
        plant: {
          select: { id: true, seedType: true, stage: true, qrCode: true },
        },
      },
      orderBy: { time: "asc" },
    })

    return apiSuccess(reminders, { headers: { "Cache-Control": "private, no-store" } })
  } catch (error: unknown) {
    if (isAuthError(error)) {
      return apiError(error.message, error.status, "UNAUTHORIZED")
    }

    return apiError(
      "Failed to fetch reminders",
      500,
      "REMINDER_FETCH_FAILED"
    )
  }
}

export async function DELETE(req: Request) {
  try {
    const { userId } = await requireSession(req)
    const id = new URL(req.url).searchParams.get("id")
    if (!id) return apiError("Reminder ID required", 400)
    const removed = await prisma.reminder.deleteMany({ where: { id, userId, plant: { userId } } })
    return removed.count ? apiSuccess({ removed: true }) : apiError("Reminder not found", 404)
  } catch (error) {
    if (isAuthError(error)) return apiError(error.message, error.status)
    return apiError("Unable to cancel this reminder.", 503)
  }
}
