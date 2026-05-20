import { resolveOrderPayableAmount } from "@/lib/orderFinancials"
import { isPaidOrder, type AdminCustomerOrderRow } from "@/lib/adminCustomers"

export type ReportPeriod = "7d" | "30d" | "month" | "all"

export type OrderItemLine = {
  product_id?: string
  name?: string
  quantity?: number
  price?: number
}

export type AdminReportOrder = AdminCustomerOrderRow & {
  items?: string | OrderItemLine[] | null
}

export type SalesReport = {
  period: ReportPeriod
  from: Date | null
  to: Date
  totalOrders: number
  paidOrders: number
  pendingPayment: number
  cancelledOrders: number
  grossRevenue: number
  averageOrderValue: number
  itemsSold: number
  byStatus: Record<string, number>
  topProducts: { key: string; name: string; qty: number; revenue: number }[]
}

export const REPORT_PERIOD_OPTIONS: { value: ReportPeriod; label: string }[] = [
  { value: "7d", label: "7 hari terakhir" },
  { value: "30d", label: "30 hari terakhir" },
  { value: "month", label: "Bulan ini" },
  { value: "all", label: "Semua waktu" },
]

export function periodRange(period: ReportPeriod): { from: Date | null; to: Date } {
  const to = new Date()
  to.setHours(23, 59, 59, 999)

  if (period === "all") return { from: null, to }

  const from = new Date()
  from.setHours(0, 0, 0, 0)

  if (period === "7d") {
    from.setDate(from.getDate() - 6)
    return { from, to }
  }

  if (period === "30d") {
    from.setDate(from.getDate() - 29)
    return { from, to }
  }

  // month
  from.setDate(1)
  return { from, to }
}

export function orderInRange(created: string, from: Date | null, to: Date): boolean {
  const t = new Date(created).getTime()
  if (!Number.isFinite(t)) return false
  if (from && t < from.getTime()) return false
  if (t > to.getTime()) return false
  return true
}

export function parseOrderItems(raw: unknown): OrderItemLine[] {
  if (!raw) return []
  if (Array.isArray(raw)) return raw as OrderItemLine[]
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw) as unknown
      return Array.isArray(parsed) ? (parsed as OrderItemLine[]) : []
    } catch {
      return []
    }
  }
  return []
}

export function buildSalesReport(orders: AdminReportOrder[], period: ReportPeriod): SalesReport {
  const { from, to } = periodRange(period)
  const inPeriod = orders.filter((o) => orderInRange(o.created, from, to))

  let grossRevenue = 0
  let paidOrders = 0
  let pendingPayment = 0
  let cancelledOrders = 0
  let itemsSold = 0
  const byStatus: Record<string, number> = {}
  const productMap = new Map<string, { name: string; qty: number; revenue: number }>()

  for (const order of inPeriod) {
    const status = String(order.status || "pending").toLowerCase()
    byStatus[status] = (byStatus[status] || 0) + 1

    if (status === "cancelled") cancelledOrders += 1

    const pay = String(order.payment_status || "").toLowerCase()
    if (pay === "pending" || pay === "checking" || pay === "waiting_verification") {
      if (status !== "cancelled") pendingPayment += 1
    }

    if (isPaidOrder(order)) {
      paidOrders += 1
      const amount = resolveOrderPayableAmount(order)
      grossRevenue += amount

      for (const item of parseOrderItems(order.items)) {
        const qty = Math.max(1, Number(item.quantity) || 1)
        const price = Math.max(0, Number(item.price) || 0)
        itemsSold += qty
        const key = String(item.product_id || item.name || "unknown").trim() || "unknown"
        const name = String(item.name || key).trim() || key
        const prev = productMap.get(key) || { name, qty: 0, revenue: 0 }
        prev.qty += qty
        prev.revenue += price * qty
        if (!prev.name && name) prev.name = name
        productMap.set(key, prev)
      }
    }
  }

  const topProducts = [...productMap.entries()]
    .map(([key, v]) => ({ key, ...v }))
    .sort((a, b) => b.qty - a.qty || b.revenue - a.revenue)
    .slice(0, 8)

  return {
    period,
    from,
    to,
    totalOrders: inPeriod.length,
    paidOrders,
    pendingPayment,
    cancelledOrders,
    grossRevenue,
    averageOrderValue: paidOrders > 0 ? Math.round(grossRevenue / paidOrders) : 0,
    itemsSold,
    byStatus,
    topProducts,
  }
}

export const ORDER_STATUS_LABELS: Record<string, string> = {
  pending: "Menunggu",
  processing: "Diproses",
  shipped: "Dikirim",
  completed: "Selesai",
  cancelled: "Dibatalkan",
}
