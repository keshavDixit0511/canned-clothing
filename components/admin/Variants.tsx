import type { ProductVariant } from "@prisma/client"
import { Operation } from "./Operation"

export function Variants({ productId, variants }: { productId: string, variants: ProductVariant[] }) {
  return <section className="shop-panel mt-6 space-y-5">
    <h2 className="text-xl font-bold">Test checkout inventory</h2>
    <p>Only variants with available stock can be sold. Set the product to In Stock after adding sizes.</p>
    {variants.map(v => <div key={v.id} className="border-t border-white/15 pt-4">
      <h3>{v.sku} · {v.size} · {v.colour} · {v.stock} available</h3>
      <p className="text-white/70">{v.measurements}</p>
      <Operation data={{ action: "adjust", variantId: v.id, previous: v.stock }} label="Adjust available stock">
        <label>Units to add or subtract<input required type="number" name="change" placeholder="e.g. -2 or 5" /></label>
      </Operation>
    </div>)}
    <Operation label="Add variant" data={{ action: "create", productId }}>
      <div className="grid gap-4 sm:grid-cols-2">
        <label>SKU<input name="sku" required maxLength={64} /></label>
        <label>Size<input name="size" required maxLength={64} /></label>
        <label>Colour<input name="colour" required maxLength={64} /></label>
        <label>Available units<input name="stock" type="number" required min={0} max={100000} /></label>
        <label className="sm:col-span-2">Measurements with units<input name="measurements" required minLength={3} maxLength={400} /></label>
      </div>
    </Operation>
  </section>
}
