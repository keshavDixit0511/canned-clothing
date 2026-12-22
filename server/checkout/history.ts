import { WAITLIST_ONLY } from "@/lib/commerce"
import { prisma } from "@/server/db/prisma"

// Explicit selection keeps the waitlist build compatible with pre-migration databases.
export function history(userId: string) {
  return prisma.order.findMany({
    where: { userId }, orderBy: { createdAt: "desc" },
    select: {
      id: true, createdAt: true, status: true, totalAmount: true,
      shippingName: true, shippingPhone: true, shippingAddr: true, shippingCity: true,
      shippingState: true, shippingZip: true, shippingCountry: true,
      totalPaise: !WAITLIST_ONLY, subtotalPaise: !WAITLIST_ONLY, taxPaise: !WAITLIST_ONLY,
      shippingPaise: !WAITLIST_ONLY, expiresAt: !WAITLIST_ONLY, tracking: !WAITLIST_ONLY,
      refundedAt: !WAITLIST_ONLY, reviewReason: !WAITLIST_ONLY, packedAt: !WAITLIST_ONLY,
      payment: { select: { provider: true, status: true, providerOrderId: !WAITLIST_ONLY } },
      items: { select: {
        id: true, productId: true, quantity: true, price: true,
        unitPaise: !WAITLIST_ONLY, productName: !WAITLIST_ONLY, sku: !WAITLIST_ONLY, size: !WAITLIST_ONLY, colour: !WAITLIST_ONLY,
        product: { select: { name: true, slug: true, images: { take: 1, orderBy: { order: "asc" } } } },
      } },
    },
  })
}
