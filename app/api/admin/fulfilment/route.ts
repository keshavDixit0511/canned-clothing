import { requireAdminSession } from "@/lib/auth"
import { checkoutRoute } from "@/server/checkout/common"
import { fulfil, operation } from "@/server/checkout/fulfilment"

export function POST(req: Request) {
  return checkoutRoute(async () => {
    await requireAdminSession(req)
    return Response.json({ result: await fulfil(operation.parse(await req.json())) })
  })
}
