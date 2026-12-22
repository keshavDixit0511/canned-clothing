import { createHash } from "node:crypto"
import { publishedProducts } from "@/server/catalogue"
import { CheckoutError, atomic, type Tx } from "./common"
import type { Basket, BasketLine, Selection } from "@/lib/checkout"

export function digest(value: unknown) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex")
}

type Edit = { id: string, revision: number, quantity?: number }
export async function editBasket(userId: string, input: Selection | Edit) {
  return atomic(async tx => {
    if ("variantId" in input) {
      const cart = await tx.cart.upsert({ where: { userId }, create: { userId }, update: {} })
      const item = await tx.cartItem.findUnique({
        where: { cartId_variantId: { cartId: cart.id, variantId: input.variantId } },
      })
      const quantity = (item?.quantity ?? 0) + input.quantity
      const variant = await available(tx, input.variantId, quantity)
      if (item) {
        await tx.cartItem.update({ where: { id: item.id }, data: { quantity, revision: { increment: 1 } } })
      } else {
        await tx.cartItem.create({ data: { cartId: cart.id, variantId: variant.id, productId: variant.productId, quantity } })
      }
    } else {
      const where = { id: input.id, revision: input.revision, cart: { userId } }
      const item = await tx.cartItem.findFirst({ where })
      if (!item) throw new CheckoutError("Cart item changed. Reload the cart.")
      if (input.quantity === undefined) {
        await tx.cartItem.delete({ where: { id: item.id } })
      } else {
        await available(tx, item.variantId ?? "", input.quantity)
        await tx.cartItem.update({ where: { id: item.id }, data: { quantity: input.quantity, revision: { increment: 1 } } })
      }
    }
    return quote(tx, userId)
  })
}

async function available(tx: Tx, id: string, quantity: number) {
  const variant = await tx.productVariant.findFirst({
    where: { id, product: { ...publishedProducts(), availabilityStatus: "IN_STOCK" } },
    include: { product: true },
  })
  if (!variant || quantity < 1 || quantity > Math.min(10, variant.stock)) {
    throw new CheckoutError("This option is unavailable in that quantity. Maximum ten per option.")
  }
  return variant
}

export async function quote(tx: Tx, userId: string, direct?: Selection): Promise<Basket> {
  const selected = direct && await available(tx, direct.variantId, direct.quantity)
  const rows = selected ? [{
    id: "", revision: 0, product: selected.product, variant: selected, quantity: direct!.quantity,
  }] : await tx.cartItem.findMany({
    where: { cart: { userId } }, orderBy: { id: "asc" }, include: { product: true, variant: true },
  })
  const listed = await tx.product.findMany({
    where: { ...publishedProducts(), id: { in: rows.map(row => row.product.id) }, availabilityStatus: "IN_STOCK" },
    select: { id: true },
  })
  const items: BasketLine[] = rows.map(({ id, revision, quantity, product, variant }) => ({
    id, revision, quantity, productId: product.id, variantId: variant?.id ?? "",
    name: product.name.replace(/^DK\s+/i, ""), slug: product.slug,
    unitPaise: Math.round(product.price * 100),
    sku: variant?.sku ?? "", size: variant?.size ?? "Select a size again", colour: variant?.colour ?? "",
    stock: variant?.stock ?? 0,
    available: !!variant && variant.productId === product.id && quantity >= 1 &&
      quantity <= Math.min(10, variant.stock) && listed.some(p => p.id === product.id),
  }))
  const subtotalPaise = items.reduce((sum, item) => sum + item.unitPaise * item.quantity, 0)
  const taxPaise = Math.round(subtotalPaise * 18 / 100)
  const totalPaise = subtotalPaise + taxPaise
  if (items.some(item => item.unitPaise < 1) || !Number.isSafeInteger(totalPaise) || totalPaise > 2147483647) {
    throw new CheckoutError("The basket contains an invalid amount.")
  }
  const totals = { subtotalPaise, taxPaise, shippingPaise: 0, totalPaise }
  // Stock may change between reads. Only price, chosen items and availability affect approval.
  const quoteHash = digest([userId, totals, items.map(item => ({ ...item, stock: undefined }))])
  return { items, ...totals, quoteHash }
}
