// The public release collects interest only. Inventory remains visible to staff.
export const WAITLIST_ONLY = process.env.NEXT_PUBLIC_STOREFRONT_MODE !== "razorpay_test"

export function publicProduct<T extends { availabilityStatus: ProductAvailabilityStatus, variants?: { stock: number }[] }>(product: T) {
  return WAITLIST_ONLY ? { ...product, availabilityStatus: "COMING_SOON" as const } : {
    ...product, stock: product.variants?.reduce((sum, v) => sum + v.stock, 0) ?? 0,
  }
}

export const PRODUCT_AVAILABILITY_STATUSES = [
  "COMING_SOON",
  "IN_STOCK",
  "OUT_OF_STOCK",
] as const

export type ProductAvailabilityStatus =
  (typeof PRODUCT_AVAILABILITY_STATUSES)[number]

export const PRODUCT_AVAILABILITY_META: Record<
  ProductAvailabilityStatus,
  { label: string; badge: string; purchasable: boolean }
> = {
  COMING_SOON: {
    label: "Coming Soon",
    badge: "amber",
    purchasable: false,
  },
  IN_STOCK: {
    label: "In Stock",
    badge: "emerald",
    purchasable: true,
  },
  OUT_OF_STOCK: {
    label: "Out of Stock",
    badge: "red",
    purchasable: false,
  },
}

export function getProductAvailabilityMeta(
  status?: string | null,
  stock?: number | null
): {
  label: string
  badge: string
  purchasable: boolean
} {
  const meta = PRODUCT_AVAILABILITY_META[status as ProductAvailabilityStatus] ?? {
    label: "In Stock",
    badge: "emerald",
    purchasable: true,
  }

  if (meta.purchasable && typeof stock === "number" && stock <= 0) {
    return PRODUCT_AVAILABILITY_META.OUT_OF_STOCK
  }

  return meta
}

export const LEAD_STATUSES = [
  "NEW",
  "CONTACTED",
  "INTERESTED",
  "NOT_INTERESTED",
  "WAITLISTED",
  "CONVERTED",
] as const

export type LeadStatus = (typeof LEAD_STATUSES)[number]

export const LEAD_STATUS_META: Record<
  LeadStatus,
  { label: string; badge: string }
> = {
  NEW: { label: "New", badge: "amber" },
  CONTACTED: { label: "Contacted", badge: "sky" },
  INTERESTED: { label: "Interested", badge: "emerald" },
  NOT_INTERESTED: { label: "Not Interested", badge: "red" },
  WAITLISTED: { label: "Waitlisted", badge: "violet" },
  CONVERTED: { label: "Converted", badge: "emerald" },
}

export function getLeadStatusMeta(status?: string | null) {
  return LEAD_STATUS_META[status as LeadStatus] ?? {
    label: "New",
    badge: "amber",
  }
}

export const LEAD_LIKED_CONCEPT_OPTIONS = [
  { value: "YES", label: "Yes" },
  { value: "MAYBE", label: "Maybe" },
  { value: "NO", label: "No" },
] as const

export const LEAD_WILLING_TO_PAY_RANGE_OPTIONS = [
  { value: "PRICE_999_1299", label: "₹999 - ₹1,299" },
  { value: "PRICE_1299_1599", label: "₹1,299 - ₹1,599" },
  { value: "PRICE_1599_1999", label: "₹1,599 - ₹1,999" },
  { value: "PRICE_1999_PLUS", label: "₹1,999+" },
] as const

export const LEAD_WOULD_RECOMMEND_OPTIONS = [
  { value: "YES", label: "Yes" },
  { value: "MAYBE", label: "Maybe" },
  { value: "NO", label: "No" },
] as const

export function getLeadLikedConceptLabel(value?: string | null) {
  return LEAD_LIKED_CONCEPT_OPTIONS.find((option) => option.value === value)?.label ?? (value ?? "Unknown")
}

export function getLeadWouldRecommendLabel(value?: string | null) {
  return LEAD_WOULD_RECOMMEND_OPTIONS.find((option) => option.value === value)?.label ?? (value ?? "Unknown")
}

export function getLeadWillingToPayRangeLabel(value?: string | null) {
  return LEAD_WILLING_TO_PAY_RANGE_OPTIONS.find((option) => option.value === value)?.label ?? (value ?? "Unknown")
}
