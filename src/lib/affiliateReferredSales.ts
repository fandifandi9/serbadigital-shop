import type {
  AffiliateCommissionLedger,
  AffiliateCommissionRule,
  CommissionType,
} from "@/lib/affiliate"
import { estimateCommissionAmount } from "@/lib/affiliate"
import { isReferredOrderPaid } from "@/lib/affiliateOrderFetch"
import { resolveLineProductId } from "@/lib/affiliateCommissions"

export type ReferredOrderRow = {
  id: string
  order_number?: string
  name?: string
  items?: string
  payment_status?: string
  payment_verified?: boolean
  affiliate_profile?: string
  affiliate_referral_code?: string
  created?: string
}

function parseItems(raw: unknown): { product_id?: string; id?: string; price?: number; quantity?: number }[] {
  if (!raw) return []
  try {
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function lineCommission(
  lineTotal: number,
  qty: number,
  rule: AffiliateCommissionRule | undefined
): number {
  if (!rule) return 0
  const type = (rule.commission_type as CommissionType) || "percent"
  const value = Number(rule.commission_value) || 0
  if (type === "fixed") return value * qty
  return estimateCommissionAmount(lineTotal, "percent", value)
}

/** Ringkasan penjualan dari pesanan referral (paid). */
export function summarizeReferredOrders(
  orders: ReferredOrderRow[],
  rules: AffiliateCommissionRule[]
): {
  paidOrderCount: number
  pendingPaymentCount: number
  soldByProduct: Record<string, number>
  earnedByProduct: Record<string, number>
  awaitingPaymentSoldByProduct: Record<string, number>
} {
  const ruleByProduct = new Map<string, AffiliateCommissionRule>()
  for (const r of rules) {
    if (r.product) ruleByProduct.set(r.product, r)
  }

  const soldByProduct: Record<string, number> = {}
  const earnedByProduct: Record<string, number> = {}
  const awaitingPaymentSoldByProduct: Record<string, number> = {}
  let paidOrderCount = 0
  let pendingPaymentCount = 0

  for (const order of orders) {
    const paid = isReferredOrderPaid(order)
    if (paid) paidOrderCount += 1
    else pendingPaymentCount += 1

    const targetMap = paid ? soldByProduct : awaitingPaymentSoldByProduct

    for (const line of parseItems(order.items)) {
      const productId = resolveLineProductId(line)
      if (!productId) continue
      const qty = Math.max(1, Number(line.quantity) || 1)
      const unitPrice = Math.max(0, Number(line.price) || 0)
      const lineTotal = unitPrice * qty
      targetMap[productId] = (targetMap[productId] || 0) + qty

      if (paid) {
        const commission = lineCommission(lineTotal, qty, ruleByProduct.get(productId))
        earnedByProduct[productId] = (earnedByProduct[productId] || 0) + commission
      }
    }
  }

  return {
    paidOrderCount,
    pendingPaymentCount,
    soldByProduct,
    earnedByProduct,
    awaitingPaymentSoldByProduct,
  }
}

/** Baris tampilan komisi dari pesanan paid yang belum ada di ledger. */
export function buildPreviewLedgerRows(
  orders: ReferredOrderRow[],
  rules: AffiliateCommissionRule[],
  ledger: AffiliateCommissionLedger[]
): AffiliateCommissionLedger[] {
  const ruleByProduct = new Map<string, AffiliateCommissionRule>()
  for (const r of rules) {
    if (r.product) ruleByProduct.set(r.product, r)
  }

  const ledgerKeys = new Set(
    ledger.map((r) => `${r.order || ""}:${r.product || ""}`)
  )

  const previews: AffiliateCommissionLedger[] = []

  for (const order of orders) {
    if (!isReferredOrderPaid(order)) continue

    for (const line of parseItems(order.items)) {
      const productId = resolveLineProductId(line)
      if (!productId) continue
      const key = `${order.id}:${productId}`
      if (ledgerKeys.has(key)) continue

      const qty = Math.max(1, Number(line.quantity) || 1)
      const unitPrice = Math.max(0, Number(line.price) || 0)
      const lineTotal = unitPrice * qty
      const rule = ruleByProduct.get(productId)
      const commission = lineCommission(lineTotal, qty, rule)
      if (commission <= 0 && !rule) continue

      const prod = rule?.expand?.product
      previews.push({
        id: `preview-${order.id}-${productId}`,
        order: order.id,
        product: productId,
        sale_amount: lineTotal,
        commission_amount: commission,
        status: "pending",
        created: order.created,
        expand: {
          product: prod
            ? {
                id: productId,
                name_id: prod.name_id,
                name_en: prod.name_en,
                image: prod.image,
              }
            : undefined,
          order: {
            id: order.id,
            order_number: order.order_number,
            name: order.name,
          },
        },
      })
    }
  }

  return previews.sort((a, b) => {
    const ta = a.created ? new Date(a.created).getTime() : 0
    const tb = b.created ? new Date(b.created).getTime() : 0
    return tb - ta
  })
}

export function mergeLedgerWithPreviews(
  ledger: AffiliateCommissionLedger[],
  previews: AffiliateCommissionLedger[]
): AffiliateCommissionLedger[] {
  const combined = [...ledger, ...previews]
  return combined.sort((a, b) => {
    const ta = a.created ? new Date(a.created).getTime() : 0
    const tb = b.created ? new Date(b.created).getTime() : 0
    return tb - ta
  })
}
