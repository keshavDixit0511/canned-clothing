import Link from "next/link"
import { redirect } from "next/navigation"
import { requireSession } from "@/lib/auth"
import { WAITLIST_ONLY } from "@/lib/commerce"
import { selectionSchema } from "@/lib/validators"
import { prisma } from "@/server/db/prisma"
import { quote } from "@/server/checkout/basket"
import { CheckoutError } from "@/server/checkout/common"
import { CartList } from "@/components/cart/CartList"
import { AddressForm } from "@/components/checkout/AddressForm"

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

export default async function CheckoutPage({ searchParams }: Props) {
  if (WAITLIST_ONLY) redirect("/products")
  const { userId } = await requireSession()
  const { variantId, quantity } = await searchParams
  const direct = variantId !== undefined || quantity !== undefined
    ? selectionSchema.safeParse({ variantId, quantity: typeof quantity === "string" ? Number(quantity) : NaN })
    : undefined
  if (direct && !direct.success) redirect("/products")
  const pending = await prisma.order.findUnique({ where: { activeBuyer: userId }, select: { expiresAt: true } })
  if (pending?.expiresAt && pending.expiresAt > new Date()) redirect("/orders")
  const basket = await quote(prisma, userId, direct?.data).catch(error => {
    if (error instanceof CheckoutError) return null
    throw error
  })
  if (!basket?.items.length || basket.items.some(item => !item.available)) {
    return <div className="shop-page max-w-xl">
      <h1>Review your selection</h1>
      <p>Some items are unavailable or your cart is empty.</p>
      <Link className="shop-button" href={direct ? "/products" : "/cart"}>Go back</Link>
    </div>
  }
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: {
    name: true, addressLine1: true, addressLine2: true, city: true, state: true, pincode: true,
  } })
  return <div className="shop-page max-w-5xl">
    <h1>Checkout</h1>
    <p>India only · Test payments · No real charges</p>
    <div className="grid items-start gap-6 md:grid-cols-2">
      <CartList key={basket.quoteHash} initial={basket} readOnly />
      <AddressForm key={basket.quoteHash} quoteHash={basket.quoteHash} direct={direct?.data} defaults={{
        shippingName: user.name ?? "", shippingAddr: [user.addressLine1, user.addressLine2].filter(Boolean).join(", "),
        shippingCity: user.city ?? "", shippingState: user.state ?? "", shippingZip: user.pincode ?? "",
      }} />
    </div>
    <Link href={direct ? "/products/" + basket.items[0].slug : "/cart"}>← Change selection</Link>
  </div>
}
