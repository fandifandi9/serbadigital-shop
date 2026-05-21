import { pb } from "@/lib/pocketbase"
import { escapePbString } from "@/lib/categories"
import { checkoutInsufficientStockMessage } from "@/lib/productAvailability"

export type CartStockLine = {
  product_id: string
  variant_id?: string
  name?: string
  quantity?: number
}

export function buildCartItemId(product_id: string, variant_id?: string): string {
  return variant_id ? `${product_id}::${variant_id}` : product_id
}

export function cartLineStockKey(product_id: string, variant_id?: string): string {
  return buildCartItemId(product_id, variant_id)
}

function orIdFilter(field: string, ids: string[]): string {
  const uniq = [...new Set(ids.map((id) => String(id || "").trim()).filter(Boolean))]
  if (!uniq.length) return ""
  return uniq.map((id) => `${field} = "${escapePbString(id)}"`).join(" || ")
}

async function fetchStockLimitsViaApi(lines: CartStockLine[]): Promise<Record<string, number> | null> {
  if (typeof window === "undefined") return null
  try {
    const res = await fetch("/api/stock/availability", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lines }),
    })
    if (!res.ok) return null
    const data = (await res.json()) as { limits?: Record<string, number> }
    return data.limits && typeof data.limits === "object" ? data.limits : null
  } catch {
    return null
  }
}

/** Stok tersedia = fisik − reservasi aktif (24 jam). */
export async function fetchStockLimits(lines: CartStockLine[]): Promise<Record<string, number>> {
  const fromApi = await fetchStockLimitsViaApi(lines)
  if (fromApi) return fromApi

  const limits: Record<string, number> = {}
  if (!lines.length) return limits

  const variantIds = [
    ...new Set(lines.map((l) => l.variant_id).filter((id): id is string => Boolean(id))),
  ]
  const productOnlyIds = [
    ...new Set(
      lines
        .filter((l) => !l.variant_id)
        .map((l) => l.product_id)
        .filter(Boolean),
    ),
  ]

  if (variantIds.length) {
    try {
      const rows = await pb.collection("product_variants").getFullList<{
        id: string
        product_id?: string
        stock?: number
        is_active?: boolean
      }>({
        filter: orIdFilter("id", variantIds),
        fields: "id,product_id,stock,is_active",
      })
      for (const v of rows) {
        const pid = String(v.product_id || "").trim()
        if (!pid) continue
        const active = v.is_active !== false
        limits[cartLineStockKey(pid, v.id)] = active ? Math.max(0, Number(v.stock) || 0) : 0
      }
    } catch (err) {
      console.warn("fetchStockLimits variants:", err)
    }
    for (const line of lines) {
      if (!line.variant_id) continue
      const key = cartLineStockKey(line.product_id, line.variant_id)
      if (limits[key] === undefined) limits[key] = 0
    }
  }

  if (productOnlyIds.length) {
    try {
      const rows = await pb.collection("products").getFullList<{
        id: string
        stock?: number
        is_active?: boolean
      }>({
        filter: orIdFilter("id", productOnlyIds),
        fields: "id,stock,is_active",
      })
      for (const p of rows) {
        const active = p.is_active !== false
        limits[cartLineStockKey(p.id)] = active ? Math.max(0, Number(p.stock) || 0) : 0
      }
    } catch (err) {
      console.warn("fetchStockLimits products:", err)
    }
    for (const pid of productOnlyIds) {
      const key = cartLineStockKey(pid)
      if (limits[key] === undefined) limits[key] = 0
    }
  }

  return limits
}

export function clampQuantityToStock(qty: number, maxStock: number): number {
  const max = Math.max(0, Math.floor(Number(maxStock) || 0))
  if (max <= 0) return 0
  return Math.min(Math.max(1, Math.floor(Number(qty) || 1)), max)
}

export type CartStockAdjustment = {
  name: string
  from: number
  to: number
  removed?: boolean
}

export function applyStockLimitsToCartItems<
  T extends { product_id: string; variant_id?: string; quantity: number; name: string },
>(items: T[], limits: Record<string, number>): { items: T[]; adjustments: CartStockAdjustment[] } {
  const adjustments: CartStockAdjustment[] = []
  const next: T[] = []

  for (const item of items) {
    const key = cartLineStockKey(item.product_id, item.variant_id)
    const max = limits[key] ?? 0
    if (max <= 0) {
      adjustments.push({ name: item.name, from: item.quantity, to: 0, removed: true })
      continue
    }
    const to = clampQuantityToStock(item.quantity, max)
    if (to !== item.quantity) {
      adjustments.push({ name: item.name, from: item.quantity, to })
    }
    next.push({ ...item, quantity: to })
  }

  return { items: next, adjustments }
}

export function cartStockToastMessage(
  adjustments: CartStockAdjustment[],
  lang: "EN" | "ID",
): string | null {
  if (!adjustments.length) return null
  const removed = adjustments.filter((a) => a.removed)
  const reduced = adjustments.filter((a) => !a.removed && a.from > a.to)
  if (lang === "EN") {
    if (removed.length && reduced.length) {
      return "Some items were removed or quantities reduced to match current stock."
    }
    if (removed.length) {
      return removed.length === 1
        ? `"${removed[0].name}" is out of stock and was removed from your cart.`
        : `${removed.length} out-of-stock items were removed from your cart.`
    }
    if (reduced.length === 1) {
      return `"${reduced[0].name}" quantity was reduced to ${reduced[0].to} (available stock).`
    }
    return "Cart quantities were updated to match available stock."
  }
  if (removed.length && reduced.length) {
    return "Beberapa item dihapus atau jumlahnya dikurangi agar sesuai stok terbaru."
  }
  if (removed.length) {
    return removed.length === 1
      ? `"${removed[0].name}" habis dan dihapus dari keranjang.`
      : `${removed.length} item habis dihapus dari keranjang.`
  }
  if (reduced.length === 1) {
    return `Jumlah "${reduced[0].name}" disesuaikan menjadi ${reduced[0].to} (sesuai stok).`
  }
  return "Jumlah keranjang disesuaikan dengan stok terbaru."
}

export function dispatchCartStockToast(message: string) {
  if (typeof window === "undefined") return
  window.dispatchEvent(new CustomEvent("toast", { detail: { message, type: "error" as const } }))
}

export function cartAddBlockedMessage(lang: "EN" | "ID", name: string): string {
  return lang === "EN"
    ? `"${name}" is out of stock.`
    : `"${name}" stok habis.`
}

export function cartMaxStockMessage(lang: "EN" | "ID", name: string, max: number): string {
  return lang === "EN"
    ? `Maximum ${max} unit(s) available for "${name}".`
    : `Maksimal ${max} untuk "${name}" (stok tersedia).`
}

type MergedCheckoutLine = {
  qty: number
  product_id: string
  variant_id?: string
  name: string
}

function mergeLinesByStockKey(lines: CartStockLine[]): MergedCheckoutLine[] {
  const merged = new Map<string, MergedCheckoutLine>()
  for (const item of lines) {
    const key = cartLineStockKey(item.product_id, item.variant_id)
    const prev = merged.get(key)
    const addQty = Math.max(1, Number(item.quantity) || 1)
    if (prev) {
      prev.qty += addQty
      continue
    }
    merged.set(key, {
      qty: addQty,
      product_id: item.product_id,
      variant_id: item.variant_id,
      name: String(item.name || "Produk"),
    })
  }
  return Array.from(merged.values())
}

/** Validasi checkout — pakai stok live dari PocketBase. */
export async function validateCartLinesStock(
  lines: CartStockLine[],
  lang: "EN" | "ID",
): Promise<void> {
  const merged = mergeLinesByStockKey(lines)
  const limits = await fetchStockLimits(merged)

  for (const entry of merged) {
    const available = limits[cartLineStockKey(entry.product_id, entry.variant_id)] ?? 0
    if (available < entry.qty) {
      throw new Error(
        checkoutInsufficientStockMessage({
          name: entry.name,
          variant: Boolean(entry.variant_id),
          lang,
        }),
      )
    }
  }
}
