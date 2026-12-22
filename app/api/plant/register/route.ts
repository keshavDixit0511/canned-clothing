import { requireSession, isAuthError } from "@/lib/auth"
import { registerPlantSchema } from "@/lib/validators"
import { apiError, apiSuccess } from "@/lib/api-response"
import { claimTin, registryEnabled } from "@/server/tins"

export async function POST(req: Request) {
  try {
    const { userId } = await requireSession(req)
    const input = registerPlantSchema.safeParse(await req.json())
    if (!input.success) return apiError("Invalid QR code", 400)
    if (!registryEnabled()) return apiError("Tin registration is currently unavailable.", 503)
    const plant = await claimTin(input.data.qrCode, userId)
    if (!plant) return apiError("This label is already claimed or no longer valid.", 409, "TIN_UNAVAILABLE")
    return apiSuccess(plant, { status: 201, headers: { "Cache-Control": "private, no-store" } })
  } catch (error) {
    if (isAuthError(error)) return apiError(error.message, error.status, "UNAUTHORIZED")
    if (error instanceof SyntaxError) return apiError("Invalid request", 400)
    if (error instanceof Object && "code" in error && error.code === "P2002") {
      return apiError("This label has already been claimed.", 409, "TIN_UNAVAILABLE")
    }
    return apiError("Unable to claim this tin. Please scan again.", 503)
  }
}
