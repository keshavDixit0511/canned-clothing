import { prisma } from "@/server/db/prisma"
import { getSession, isAuthError } from "@/lib/auth"

export async function GET(req: Request) {
  try {
    const session = await getSession(req)
    const entry = session && await prisma.leaderboard.findUnique({ where: { userId: session.userId } })
    if (!entry) return Response.json({ points: 0, rank: null })
    const ahead = await prisma.leaderboard.count({
      where: {
        user: { disabledAt: null, clerkUserId: { not: null } },
        OR: [{ points: { gt: entry.points } }, { points: entry.points, userId: { lt: entry.userId } }],
      },
    })
    return Response.json({ points: entry.points, rank: ahead + 1 }, { headers: { "Cache-Control": "private, no-store" } })
  } catch (error) {
    if (isAuthError(error)) return Response.json({ error: error.message }, { status: error.status })
    return Response.json({ error: "Could not load your points." }, { status: 503 })
  }
}
