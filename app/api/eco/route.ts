import { requireSession, isAuthError } from "@/lib/auth"
import { personalImpact } from "@/server/impact"

export async function GET(req: Request) {
  try {
    const { userId } = await requireSession(req)
    const data = await personalImpact(userId)
    return Response.json({
      ...data, treesPlanted: data.registered, ecoScore: data.points,
    }, { headers: { "Cache-Control": "private, no-store" } })
  } catch (error) {
    if (isAuthError(error)) return Response.json({ error: error.message }, { status: error.status })
    return Response.json({ error: "Could not load your garden." }, { status: 503 })
  }
}
