import { requireAdminSession, isAuthError } from "@/lib/auth"
import { manageTin, registryEnabled, tinAction } from "@/server/tins"

export async function POST(request: Request) {
  try {
    await requireAdminSession(request)
    if (!registryEnabled()) return Response.json({ error: "Tin registry is offline." }, { status: 503 })
    const parsed = tinAction.safeParse(await request.json())
    if (!parsed.success) return Response.json({ error: parsed.error.issues[0].message }, { status: 400 })
    if (!await manageTin(parsed.data)) {
      return Response.json({ error: "Check the product and serial. Claimed or inactive labels cannot be changed." }, { status: 409 })
    }
    return Response.json({ ok: true })
  } catch (error) {
    if (isAuthError(error)) return Response.json({ error: error.message }, { status: error.status })
    if (error instanceof SyntaxError) return Response.json({ error: "Invalid request" }, { status: 400 })
    if (error instanceof Object && "code" in error && error.code === "P2002") {
      return Response.json({ error: "That serial has already been issued." }, { status: 409 })
    }
    return Response.json({ error: "Unable to update this tin. Check its status before retrying." }, { status: 503 })
  }
}
