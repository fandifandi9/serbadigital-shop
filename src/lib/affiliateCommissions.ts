import type PocketBase from "pocketbase"
import {
  AFFILIATE_COLLECTIONS,
  estimateCommissionAmount,
  type AffiliateCommissionRule,
  type CommissionType,
} from "@/lib/affiliate"
import { isOrderGatewayCheckout } from "@/lib/orderPaymentGateway"
import { affiliateHasPickedProduct } from "@/lib/affiliateProductPicks"
import {
  fetchAllOrdersWithAffiliateAttribution,
  isReferredOrderPaid,
} from "@/lib/affiliateOrderFetch"

type OrderForCommission = {
  id: string
  user_id?: string
  payment_status?: string
  payment_verified?: boolean
  payment_method?: string
  payment_mode?: string
  affiliate_profile?: string
  affiliate_referral_code?: string
  items?: string
}

type CartLine = {
  id?: string
  product_id?: string
  price?: number
  quantity?: number
}

export type AffiliateCommissionRecordResult = {
  created: number
  skipped: boolean
  reason?: string
}

function escapeFilterValue(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')
}

export function shouldAccrueAffiliateCommission(order: OrderForCommission): boolean {
  if (String(order.payment_status || "").toLowerCase() !== "paid") return false
  if (!order.affiliate_profile?.trim()) return false
  if (isOrderGatewayCheckout(order)) return true
  if (order.payment_verified === true) return true
  /** Transfer manual: setelah customer upload bukti, status sudah paid meski belum ACC admin */
  const method = String(order.payment_method || "").toLowerCase()
  if (method === "manual") return true
  return false
}

/** Ambil product id PocketBase dari baris keranjang (dukung id varian `prod::var`). */
export function resolveLineProductId(line: CartLine): string {
  const direct = String(line.product_id || "").trim()
  if (direct && !direct.includes("::")) return direct
  const cartKey = String(line.id || "").trim()
  if (cartKey.includes("::")) return cartKey.split("::")[0] || ""
  if (direct.includes("::")) return direct.split("::")[0] || ""
  return direct || cartKey
}

export async function resolveAffiliateProfileByReferralCode(
  pb: PocketBase,
  referralCode: string,
  buyerUserId?: string
): Promise<{ profileId: string; code: string } | null> {
  const code = referralCode.trim()
  if (!code) return null
  try {
    const profile = await pb
      .collection(AFFILIATE_COLLECTIONS.profiles)
      .getFirstListItem<{ id: string; user?: string; status?: string; referral_code?: string }>(
        `referral_code = "${escapeFilterValue(code)}" && status = "active"`
      )
    if (buyerUserId && profile.user === buyerUserId) return null
    return { profileId: profile.id, code: profile.referral_code || code }
  } catch {
    return null
  }
}

function parseOrderItems(raw: unknown): CartLine[] {
  if (!raw) return []
  try {
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw
    return Array.isArray(parsed) ? (parsed as CartLine[]) : []
  } catch {
    return []
  }
}

/**
 * Buat baris ledger komisi untuk order yang sudah dibayar (idempotent per order).
 * Panggil dari webhook gateway, upload bukti (manual), atau admin ACC pembayaran.
 */
export async function recordAffiliateCommissionsForOrder(
  pb: PocketBase,
  orderId: string
): Promise<AffiliateCommissionRecordResult> {
  const order = await pb.collection("orders").getOne<OrderForCommission>(orderId)

  if (!shouldAccrueAffiliateCommission(order)) {
    const why =
      String(order.payment_status || "").toLowerCase() !== "paid"
        ? "payment_not_paid"
        : !order.affiliate_profile?.trim()
          ? "no_affiliate_on_order"
          : "payment_not_eligible"
    return { created: 0, skipped: true, reason: why }
  }

  const affiliateId = String(order.affiliate_profile || "").trim()
  if (!affiliateId) return { created: 0, skipped: true, reason: "no_affiliate_on_order" }

  const existing = await pb
    .collection(AFFILIATE_COLLECTIONS.ledger)
    .getList(1, 1, { filter: `order = "${escapeFilterValue(orderId)}"` })
    .catch(() => ({ items: [] }))
  if (existing.items.length > 0) {
    return { created: 0, skipped: true, reason: "already_recorded" }
  }

  const lines = parseOrderItems(order.items)
  if (!lines.length) return { created: 0, skipped: true, reason: "empty_items" }

  const rules = await pb.collection(AFFILIATE_COLLECTIONS.rules).getFullList<AffiliateCommissionRule>({
    filter: "is_active = true",
  })
  const ruleByProduct = new Map<string, AffiliateCommissionRule>()
  for (const r of rules) {
    if (r.product) ruleByProduct.set(r.product, r)
  }

  let created = 0
  let missingRule = 0
  for (const line of lines) {
    const productId = resolveLineProductId(line)
    if (!productId) continue
    const rule = ruleByProduct.get(productId)
    if (!rule) {
      missingRule += 1
      continue
    }

    const picked = await affiliateHasPickedProduct(pb, affiliateId, productId)
    if (!picked) {
      missingRule += 1
      continue
    }

    const qty = Math.max(1, Number(line.quantity) || 1)
    const unitPrice = Math.max(0, Number(line.price) || 0)
    const lineTotal = unitPrice * qty
    const type = (rule.commission_type as CommissionType) || "percent"
    const value = Number(rule.commission_value) || 0

    let commissionAmount = 0
    if (type === "fixed") {
      commissionAmount = value * qty
    } else {
      commissionAmount = estimateCommissionAmount(lineTotal, "percent", value)
    }

    if (commissionAmount <= 0) continue

    await pb.collection(AFFILIATE_COLLECTIONS.ledger).create({
      affiliate: affiliateId,
      order: orderId,
      product: productId,
      sale_amount: lineTotal,
      commission_amount: commissionAmount,
      status: "pending",
    })
    created += 1
  }

  if (created === 0) {
    return {
      created: 0,
      skipped: true,
      reason: missingRule > 0 ? "no_commission_rule_for_products" : "zero_commission",
    }
  }

  return { created, skipped: false }
}

/** Coba catat komisi + log ringkas (dev/admin). */
export async function tryRecordAffiliateCommissionsForOrder(
  pb: PocketBase,
  orderId: string,
  label = "affiliate"
): Promise<AffiliateCommissionRecordResult> {
  try {
    const result = await recordAffiliateCommissionsForOrder(pb, orderId)
    if (result.created > 0) {
      console.info(`[${label}] affiliate commission rows=${result.created} order=${orderId}`)
    } else if (result.reason && result.reason !== "already_recorded") {
      console.warn(`[${label}] affiliate commission skipped order=${orderId} reason=${result.reason}`)
    }
    return result
  } catch (err) {
    console.error(`[${label}] affiliate commission failed order=${orderId}`, err)
    return { created: 0, skipped: true, reason: "error" }
  }
}

export type CommissionLedgerStatus = "pending" | "confirmed" | "paid" | "cancelled"

export type CommissionLedgerRow = {
  id: string
  affiliate?: string
  order?: string
  product?: string
  sale_amount?: number
  commission_amount?: number
  status?: CommissionLedgerStatus
  created?: string
  expand?: {
    affiliate?: {
      id?: string
      display_name?: string
      referral_code?: string
      user?: string
      bank_name?: string
      bank_account_number?: string
      bank_account_holder?: string
    }
    order?: { id?: string; order_number?: string }
    product?: { id?: string; name_id?: string; name_en?: string }
  }
}

/** Pending → confirmed jika sudah lewat hold_days dari syarat pencairan aktif. */
export async function confirmEligibleAffiliateCommissions(
  pb: PocketBase
): Promise<{ updated: number; holdDays: number }> {
  let holdDays = 14
  try {
    const termsList = await pb
      .collection(AFFILIATE_COLLECTIONS.payoutTerms)
      .getList<{ hold_days?: number }>(1, 1, { filter: "is_current = true", sort: "-version" })
    holdDays = Math.max(0, Number(termsList.items[0]?.hold_days) || 14)
  } catch {
    /* pakai default */
  }

  const msPerDay = 24 * 60 * 60 * 1000
  const eligibleBefore = new Date(Date.now() - holdDays * msPerDay).toISOString()

  let pending: CommissionLedgerRow[] = []
  try {
    pending = await pb.collection(AFFILIATE_COLLECTIONS.ledger).getFullList<CommissionLedgerRow>({
      filter: `status = "pending" && created <= "${eligibleBefore.replace(/"/g, '\\"')}"`,
      sort: "created",
    })
  } catch {
    return { updated: 0, holdDays }
  }

  let updated = 0
  for (const row of pending) {
    try {
      await pb.collection(AFFILIATE_COLLECTIONS.ledger).update(row.id, {
        status: "confirmed",
        confirmed_at: new Date().toISOString(),
      })
      updated += 1
    } catch {
      /* skip */
    }
  }

  return { updated, holdDays }
}

export type SyncAllCommissionsResult = {
  scanned: number
  attached: number
  ordersRecorded: number
  ledgerRowsCreated: number
  alreadyRecorded: number
  skippedNotPaid: number
  issues: { orderId: string; orderNumber?: string; reason: string }[]
}

/** Isi affiliate_profile dari kode referral jika kosong. */
export async function ensureAffiliateProfileOnOrder(
  pb: PocketBase,
  order: OrderForCommission & { affiliate_referral_code?: string; user_id?: string }
): Promise<OrderForCommission> {
  if (String(order.affiliate_profile || "").trim()) return order
  const code = String(order.affiliate_referral_code || "").trim()
  if (!code) return order

  const resolved = await resolveAffiliateProfileByReferralCode(pb, code, order.user_id)
  if (!resolved) return order

  return pb.collection("orders").update<OrderForCommission>(order.id, {
    affiliate_profile: resolved.profileId,
    affiliate_referral_code: resolved.code,
  })
}

/**
 * Scan semua pesanan referral yang sudah dibayar; lampirkan profil jika perlu; catat komisi yang belum ada.
 */
export async function syncAllMissingAffiliateCommissions(
  pb: PocketBase
): Promise<SyncAllCommissionsResult> {
  const orders = await fetchAllOrdersWithAffiliateAttribution(pb)
  const result: SyncAllCommissionsResult = {
    scanned: orders.length,
    attached: 0,
    ordersRecorded: 0,
    ledgerRowsCreated: 0,
    alreadyRecorded: 0,
    skippedNotPaid: 0,
    issues: [],
  }

  for (const raw of orders) {
    let order: OrderForCommission & { affiliate_referral_code?: string; user_id?: string; order_number?: string } =
      raw

    if (!order.affiliate_profile?.trim() && order.affiliate_referral_code?.trim()) {
      const before = order.affiliate_profile
      order = await ensureAffiliateProfileOnOrder(pb, order)
      if (order.affiliate_profile?.trim() && !before?.trim()) result.attached += 1
    }

    if (!isReferredOrderPaid(order)) {
      result.skippedNotPaid += 1
      continue
    }

    if (!shouldAccrueAffiliateCommission(order)) {
      result.issues.push({
        orderId: order.id,
        orderNumber: raw.order_number,
        reason: "payment_not_eligible",
      })
      continue
    }

    const r = await tryRecordAffiliateCommissionsForOrder(pb, order.id, "sync-all")
    if (r.created > 0) {
      result.ordersRecorded += 1
      result.ledgerRowsCreated += r.created
    } else if (r.reason === "already_recorded") {
      result.alreadyRecorded += 1
    } else if (r.reason && r.reason !== "error") {
      result.issues.push({
        orderId: order.id,
        orderNumber: raw.order_number,
        reason: r.reason,
      })
    } else if (r.reason === "error") {
      result.issues.push({
        orderId: order.id,
        orderNumber: raw.order_number,
        reason: "error",
      })
    }
  }

  return result
}
