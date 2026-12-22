import { redirect } from "next/navigation"
import Link from "next/link"
import { requireSession } from "@/lib/auth"
import { WAITLIST_ONLY } from "@/lib/commerce"
import { CartList } from "@/components/cart/CartList"
import { quote } from "@/server/checkout/basket"
import { prisma } from "@/server/db/prisma"

export default async function CartPage() {
  if (WAITLIST_ONLY) redirect("/products")
  const { userId } = await requireSession()
  const cart = await quote(prisma, userId)
  return <div className="shop-page max-w-2xl">
    <h1>Your cart</h1>
    <p>Test checkout · Stock is reserved after you confirm delivery details.</p>
    <CartList initial={cart} key={cart.quoteHash} />
    <Link href="/orders" className="text-emerald-300">Resume a payment in My orders →</Link>
  </div>
}
