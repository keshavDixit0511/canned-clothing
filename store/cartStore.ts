import { create } from "zustand"

export const useCartStore = create<{ count: number }>(() => ({ count: 0 }))
