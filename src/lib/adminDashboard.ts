import { resolveOrderPayableAmount } from "@/lib/orderFinancials"

export type DashboardOrder = {
  id: string
  order_number?: string
  name?: string
  email?: string
  total?: number
  grand_total?: number
  status?: string
  payment_status?: string
  created: string
}

export const ORDER_STATUS_UI: {
  key: string
  label: string
  dot: string
  bar: string
  pill: string
}[] = [
  { key: "pending", label: "Menunggu", dot: "bg-amber-400", bar: "bg-amber-400", pill: "bg-amber-50 text-amber-800" },
  { key: "processing", label: "Diproses", dot: "bg-sky-500", bar: "bg-sky-500", pill: "bg-sky-50 text-sky-800" },
  { key: "shipped", label: "Dikirim", dot: "bg-violet-500", bar: "bg-violet-500", pill: "bg-violet-50 text-violet-800" },
  { key: "completed", label: "Selesai", dot: "bg-emerald-500", bar: "bg-emerald-500", pill: "bg-emerald-50 text-emerald-800" },
  { key: "cancelled", label: "Dibatalkan", dot: "bg-rose-500", bar: "bg-rose-500", pill: "bg-rose-50 text-rose-800" },
]

export function countOrdersByStatus(orders: DashboardOrder[]): Record<string, number> {
  const map: Record<string, number> = {}
  for (const o of orders) {
    const k = String(o.status || "pending").toLowerCase()
    map[k] = (map[k] || 0) + 1
  }
  return map
}

export function paymentLabel(paymentStatus?: string): { label: string; className: string } {
  const p = String(paymentStatus || "").toLowerCase()
  if (p === "paid") return { label: "Lunas", className: "bg-emerald-50 text-emerald-700" }
  if (p === "refund" || p === "refunded") return { label: "Refund", className: "bg-slate-100 text-slate-600" }
  if (p === "checking" || p === "waiting_verification") {
    return { label: "Verifikasi", className: "bg-amber-50 text-amber-800" }
  }
  return { label: "Menunggu", className: "bg-amber-50 text-amber-800" }
}

export function statusUi(status?: string) {
  const k = String(status || "pending").toLowerCase()
  return ORDER_STATUS_UI.find((s) => s.key === k) ?? ORDER_STATUS_UI[0]
}

export function formatDashboardDate(iso?: string): string {
  if (!iso) return "—"
  try {
    return new Date(iso).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    })
  } catch {
    return "—"
  }
}

export function formatCompactRp(value: number): string {
  if (value >= 1_000_000) return `Rp ${(value / 1_000_000).toFixed(1).replace(".", ",")}jt`
  if (value >= 1_000) return `Rp ${Math.round(value / 1_000)}rb`
  return `Rp ${value.toLocaleString("id-ID")}`
}

export function orderDisplayNumber(o: DashboardOrder): string {
  return String(o.order_number || "").trim() || `ORD-${o.id.slice(0, 8).toUpperCase()}`
}

export function orderAmount(o: DashboardOrder): number {
  return resolveOrderPayableAmount(o)
}

export type TopAffiliateRow = {
  profileId: string
  name: string
  niche: string
  total: number
  referrals: number
}

export function aggregateTopAffiliates(
  commissions: { affiliate?: string; commission_amount?: number; status?: string }[],
  profiles: { id: string; display_name?: string; referral_code?: string; content_niche?: string }[],
  limit = 5,
): TopAffiliateRow[] {
  const profileById = new Map(profiles.map((p) => [p.id, p]))
  const totals = new Map<string, { total: number; count: number }>()

  for (const row of commissions) {
    const id = String(row.affiliate || "").trim()
    if (!id) continue
    const st = String(row.status || "").toLowerCase()
    if (st === "cancelled") continue
    const amt = Math.max(0, Number(row.commission_amount) || 0)
    const prev = totals.get(id) || { total: 0, count: 0 }
    prev.total += amt
    prev.count += 1
    totals.set(id, prev)
  }

  return [...totals.entries()]
    .map(([profileId, v]) => {
      const p = profileById.get(profileId)
      return {
        profileId,
        name: String(p?.display_name || p?.referral_code || "Affiliate").trim(),
        niche: String((p as { content_niche?: string })?.content_niche || "Affiliate").trim(),
        total: v.total,
        referrals: v.count,
      }
    })
    .sort((a, b) => b.total - a.total)
    .slice(0, limit)
}
