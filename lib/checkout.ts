export type Selection = { variantId: string, quantity: number }
export type Totals = { subtotalPaise: number, taxPaise: number, shippingPaise: number, totalPaise: number }

export type BasketLine = Selection & {
  id: string, revision: number, productId: string, name: string, slug: string,
  sku: string, size: string, colour: string, unitPaise: number, stock: number, available: boolean
}
export type Basket = Totals & { items: BasketLine[], quoteHash: string }

export function rupees(paise: number) {
  return (paise / 100).toLocaleString("en-IN", { style: "currency", currency: "INR" })
}
