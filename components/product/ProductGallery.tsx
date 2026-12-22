"use client"

import { useState } from "react"
import Image from "next/image"
import { PhotoPending } from "./PhotoPending"

interface ProductGalleryProps {
  images: { url: string, order: number }[]
  productName?: string
  seed?: string
}

export function ProductGallery({ images, productName = "Product", seed }: ProductGalleryProps) {
  const [selected, setSelected] = useState("")
  const [broken, setBroken] = useState<string[]>([])
  const sorted = images.filter(img => !broken.includes(img.url)).sort((a, b) => a.order - b.order)
  const index = Math.max(0, sorted.findIndex(img => img.url === selected))
  const active = sorted[index]

  return <div className="product-gallery">
    <div className={active ? "gallery-photo" : "gallery-photo empty"}>
      {active ? <Image key={active.url} src={active.url} fill
        sizes="(max-width: 899px) 100vw, 50vw" className="object-contain"
        alt={productName + ", image " + (index + 1) + " of " + sorted.length}
        onError={() => setBroken(list => [...list, active.url])} /> : <PhotoPending seed={seed} />}
    </div>
    {sorted.length > 1 && <div className="gallery-choices" role="group" aria-label="Product photos">
      {sorted.map(({ url, order }, i) => <button key={order + url} aria-pressed={i === index}
          aria-label={"Show image " + (i + 1)} onClick={() => setSelected(url)}>
        <Image src={url} alt="" fill sizes="64px" className="object-cover" />
      </button>)}
    </div>}
  </div>
}

export default ProductGallery
