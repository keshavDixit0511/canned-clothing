import { requireSession } from "@/lib/auth"
import { lineSchema, selectionSchema } from "@/lib/validators"
import { checkoutRoute } from "@/server/checkout/common"
import { editBasket, quote } from "@/server/checkout/basket"
import { expireReservations } from "@/server/checkout/orders"
import { prisma } from "@/server/db/prisma"

export function GET(req: Request) {
  return checkoutRoute(async () => {
    const { userId } = await requireSession(req)
    const params = new URL(req.url).searchParams
    const direct = params.has("variantId") ? selectionSchema.parse({
      variantId: params.get("variantId"), quantity: Number(params.get("quantity")),
    }) : undefined
    return Response.json(await quote(prisma, userId, direct), { headers: { "Cache-Control": "private, no-store" } })
  })
}

function edit(req: Request, method: "add" | "set" | "remove") {
  return checkoutRoute(async () => {
    const { userId } = await requireSession(req)
    const schema = method === "add" ? selectionSchema : method === "remove" ? lineSchema :
      lineSchema.extend({ quantity: selectionSchema.shape.quantity })
    const input = schema.parse(await req.json())
    if (method !== "remove") await expireReservations()
    return Response.json(await editBasket(userId, input))
  })
}

export function POST(req: Request) { return edit(req, "add") }
export function PATCH(req: Request) { return edit(req, "set") }
export function DELETE(req: Request) { return edit(req, "remove") }
