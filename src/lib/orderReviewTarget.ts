export type ParsedOrderItem = {
  id?: string
  product_id?: string
  variant_id?: string
  name?: string
}

export function parseOrderItems(raw: unknown): ParsedOrderItem[] {
  if (!raw) return []
  if (Array.isArray(raw)) return raw as ParsedOrderItem[]
  if (typeof raw === "object") {
    try {
      const asRecord = raw as Record<string, unknown>
      if (Array.isArray(asRecord.items)) return asRecord.items as ParsedOrderItem[]
    } catch {
      return []
    }
  }
  if (typeof raw !== "string") return []
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed as ParsedOrderItem[]
  } catch {
    return []
  }
}

export function resolveReviewTargetFromItem(item?: ParsedOrderItem): {
  productId: string
  variantId: string
} {
  if (!item) return { productId: "", variantId: "" }
  const rawId = String(item.id || "").trim()
  const hasCompoundId = rawId.includes("::")
  const [idProduct, idVariant] = hasCompoundId ? rawId.split("::") : [rawId, ""]
  const productId = String(item.product_id || idProduct || "").trim()
  const variantId = String(item.variant_id || idVariant || "").trim()
  return { productId, variantId }
}
