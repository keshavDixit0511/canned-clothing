"use client"

import { useState } from "react"
import Link from "next/link"
import Image from "next/image"
import { ArrowUpRight } from "lucide-react"
import { getProductAvailabilityMeta, WAITLIST_ONLY } from "@/lib/commerce"
import { PhotoPending } from "./PhotoPending"

export type StoreProduct = {
  id: string
  slug: string
  name: string
  activity: string
  seedType: string
  price: number
  images: { url: string }[]
  stock: number
  availabilityStatus: string
}

export function ProductCard({ product, featured = false }: { product: StoreProduct, featured?: boolean }) {
  const [broken, setBroken] = useState("")
  const image = product.images[0]?.url
  const available = !WAITLIST_ONLY && getProductAvailabilityMeta(product.availabilityStatus, product.stock).purchasable
  const Tag = featured ? "h3" : "h2"
  const price = product.price.toLocaleString("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0 })
  return <Link href={"/products/" + product.slug} className="store-card" prefetch={false}>
    <div className="card-media">
      {image && broken !== image
        ? <Image src={image} alt="" fill sizes="(max-width: 359px) 100vw, (max-width: 767px) 50vw, 33vw"
            className="object-cover" onError={() => setBroken(image)} />
        : <PhotoPending seed={product.seedType}/>}
    </div>
    <div className="card-meta">{product.activity === "daily" ? "Daily wear" : product.activity} · {product.seedType} seeds</div>
    <Tag>{product.name}</Tag>
    <div className="card-foot">
      <span>{WAITLIST_ONLY && <span className="sr-only">Expected price </span>}{price}</span>
      <span>{available ? "View product" : "Join waitlist"}<ArrowUpRight size={16} aria-hidden="true" /></span>
    </div>
  </Link>
}
