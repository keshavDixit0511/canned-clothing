"use client"

import { useAuth } from "@clerk/nextjs"
import { usePathname } from "next/navigation"
import { useEffect } from "react"
import { useCartStore } from "@/store/cartStore"
import type { Basket } from "@/lib/checkout"
import { shopRequest } from "@/lib/shop-request"

export function refreshCount() {
  window.dispatchEvent(new Event("cart-change"))
}

export function useCart() {
  const { userId } = useAuth()
  const path = usePathname()
  const count = useCartStore(state => state.count)
  useEffect(() => {
    let current = 0
    function refresh() {
      const version = ++current
      if (!userId) return useCartStore.setState({ count: 0 })
      shopRequest<Basket>("/api/cart", "GET").then(basket => {
        if (version === current) useCartStore.setState({ count: basket.items.reduce((n, item) => n + item.quantity, 0) })
      }).catch(() => {
        if (version === current) useCartStore.setState({ count: 0 })
      })
    }
    refresh()
    window.addEventListener("cart-change", refresh)
    window.addEventListener("focus", refresh)
    return () => {
      current++
      window.removeEventListener("cart-change", refresh)
      window.removeEventListener("focus", refresh)
    }
  }, [userId, path])
  return count
}
