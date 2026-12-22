import { prisma } from "@/server/db/prisma"

export async function GET(req: Request) {
  try {
    const limit = Number(new URL(req.url).searchParams.get("limit") ?? 10)
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
      return Response.json({ error: "Limit must be 1 to 50." }, { status: 400 })
    }
    const entries = await prisma.leaderboard.findMany({
      where: { user: { disabledAt: null, clerkUserId: { not: null } } },
      take: limit, orderBy: [{ points: "desc" }, { userId: "asc" }],
      select: { points: true, user: { select: { _count: { select: { plants: true } } } } },
    })
    return Response.json(entries.map((entry, i) => ({
      rank: i + 1, points: entry.points, plantsCount: entry.user._count.plants,
      user: { name: "Grower " + (i + 1), image: null },
    })))
  } catch {
    return Response.json({ error: "Could not load leaderboard." }, { status: 503 })
  }
}
