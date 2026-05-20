import type { AffiliateCommissionLedger, AffiliateCommissionRule } from "@/lib/affiliate"

export type AffiliateDashboardStats = {
  totalCommission: number
  pendingPayout: number
  paidOut: number
  conversions: number
  conversionRate: number
  activeProducts: number
  maxCommissionPercent: number
}

export type ProductAffiliateStats = {
  productId: string
  sold: number
  earned: number
  clicks: number
}

export function computeDashboardStats(
  ledger: AffiliateCommissionLedger[],
  rules: AffiliateCommissionRule[],
  extra?: {
    totalClicks?: number
    referredOrderCount?: number
    estimatedPendingCommission?: number
    pickedProductCount?: number
  }
): AffiliateDashboardStats {
  const sum = (rows: AffiliateCommissionLedger[]) =>
    rows.reduce((a, r) => a + (Number(r.commission_amount) || 0), 0)

  const active = ledger.filter((r) => r.status !== "cancelled" && !String(r.id).startsWith("preview-"))
  const previewRows = ledger.filter((r) => String(r.id).startsWith("preview-"))
  const pendingPayout =
    sum(active.filter((r) => r.status === "pending" || r.status === "confirmed")) +
  sum(previewRows)
  const paidOut = sum(active.filter((r) => r.status === "paid"))
  const totalCommission = sum(active) + sum(previewRows)

  const orderIds = new Set(ledger.map((r) => r.order).filter(Boolean) as string[])
  const ledgerConversions = orderIds.size
  const conversions = Math.max(ledgerConversions, extra?.referredOrderCount ?? 0)
  const totalClicks = Math.max(0, extra?.totalClicks ?? 0)

  const maxCommissionPercent = rules
    .filter((r) => r.commission_type !== "fixed")
    .reduce((m, r) => Math.max(m, Number(r.commission_value) || 0), 0)

  const conversionRate =
    totalClicks > 0
      ? Math.min(100, Math.round((conversions / totalClicks) * 100))
      : conversions > 0
        ? 100
        : 0

  return {
    totalCommission,
    pendingPayout,
    paidOut,
    conversions,
    conversionRate,
    activeProducts: extra?.pickedProductCount ?? rules.length,
    maxCommissionPercent,
  }
}

export function computeProductStats(
  ledger: AffiliateCommissionLedger[],
  extra?: {
    soldByProduct?: Record<string, number>
    earnedByProduct?: Record<string, number>
    clicksByProduct?: Record<string, number>
  }
): Map<string, ProductAffiliateStats> {
  const map = new Map<string, ProductAffiliateStats>()

  const ensure = (productId: string): ProductAffiliateStats => {
    const cur = map.get(productId) || { productId, sold: 0, earned: 0, clicks: 0 }
    map.set(productId, cur)
    return cur
  }

  for (const row of ledger) {
    if (!row.product || row.status === "cancelled") continue
    const cur = ensure(row.product)
    cur.sold += 1
    cur.earned += Number(row.commission_amount) || 0
  }

  if (extra?.soldByProduct) {
    for (const [productId, qty] of Object.entries(extra.soldByProduct)) {
      const cur = ensure(productId)
      cur.sold = Math.max(cur.sold, qty)
    }
  }

  if (extra?.earnedByProduct) {
    for (const [productId, earned] of Object.entries(extra.earnedByProduct)) {
      const cur = ensure(productId)
      cur.earned = Math.max(cur.earned, earned)
    }
  }

  if (extra?.clicksByProduct) {
    for (const [productId, clicks] of Object.entries(extra.clicksByProduct)) {
      const cur = ensure(productId)
      cur.clicks = clicks
    }
  }

  return map
}

export function topProductsByEarnings(
  ledger: AffiliateCommissionLedger[],
  limit = 5
): { productId: string; name: string; earned: number; sold: number }[] {
  const map = computeProductStats(ledger)
  return topProductsFromStatsMap(map, ledger, [], limit)
}

/** Top produk terlaris affiliate (urut: terjual desc, lalu earned). */
export function topProductsFromStatsMap(
  productStats: Map<string, ProductAffiliateStats>,
  ledger: AffiliateCommissionLedger[],
  rules: { product?: string; expand?: { product?: { name_id?: string; name_en?: string } } }[],
  limit = 5
): { productId: string; name: string; earned: number; sold: number }[] {
  return [...productStats.values()]
    .filter((p) => p.sold > 0 || p.earned > 0)
    .sort((a, b) => b.sold - a.sold || b.earned - a.earned)
    .slice(0, limit)
    .map((p) => {
      const row = ledger.find((r) => r.product === p.productId)
      const rule = rules.find((r) => r.product === p.productId)
      const name =
        row?.expand?.product?.name_id ||
        row?.expand?.product?.name_en ||
        rule?.expand?.product?.name_id ||
        rule?.expand?.product?.name_en ||
        p.productId
      return { productId: p.productId, name, earned: p.earned, sold: p.sold }
    })
}

export function totalUnitsSold(productStats: Map<string, ProductAffiliateStats>): number {
  return [...productStats.values()].reduce((a, p) => a + p.sold, 0)
}

export function ledgerCustomerLabel(row: AffiliateCommissionLedger): string {
  const order = row.expand?.order
  const name = order?.name?.trim() || order?.expand?.user?.name?.trim()
  if (name) {
    const parts = name.split(/\s+/)
    if (parts.length >= 2) return `${parts[0]} ${parts[1].charAt(0)}.`
    return name.length > 12 ? `${name.slice(0, 10)}…` : name
  }
  if (order?.order_number) return `#${order.order_number}`
  return "—"
}

export function formatRp(n: number): string {
  return `Rp ${Math.round(n).toLocaleString("id-ID")}`
}

export function formatRpShort(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)} jt`
  if (n >= 1_000) return `${Math.round(n / 1_000)} rb`
  return String(Math.round(n))
}
