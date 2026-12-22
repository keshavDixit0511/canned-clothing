// hooks/index.ts
// Single import point for all custom hooks.
// Usage: import { useCart, usePlants } from "@/hooks"

// ── Utility hooks ─────────────────────────────────────────────────────────────
export { useInView }     from "./useInView"
export { useCountUp }    from "./useCountUp"
export { useMouseDrag }  from "./useMouseDrag"

// ── Feature hooks ─────────────────────────────────────────────────────────────
export { useCart }        from "./useCart"
export { useEcoStats }    from "./useEcoStats"
export { useLeaderboard } from "./useLeaderboard"
export { usePlants }      from "./usePlants"
export { useProducts, useProduct } from "./useProducts"

// ── Type exports ──────────────────────────────────────────────────────────────
export type { EcoStats }                                                    from "./useEcoStats"
export type { LeaderboardEntry, MyRank }                                    from "./useLeaderboard"
export type { Plant, GrowthLog, PlantStage, RegisterPlantPayload }          from "./usePlants"
export type { Product, ProductImage, ProductFilters }                       from "./useProducts"