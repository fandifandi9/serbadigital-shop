import type PocketBase from "pocketbase"
import type { ReferredOrderRow } from "@/lib/affiliateReferredSales"

function escapeFilterValue(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')
}

export function isReferredOrderPaid(order: ReferredOrderRow): boolean {
  const ps = String(order.payment_status || "").toLowerCase()
  if (ps === "paid") return true
  if (order.payment_verified === true) return true
  return false
}

/** Ambil semua pesanan referral (gabung filter profile + kode, hindari gagal OR di PB). */
export async function fetchReferredOrdersForAffiliate(
  pb: PocketBase,
  profileId: string,
  referralCode: string
): Promise<{ orders: ReferredOrderRow[]; errors: string[] }> {
  const errors: string[] = []
  const byId = new Map<string, ReferredOrderRow>()
  const pid = escapeFilterValue(profileId)

  const merge = (rows: ReferredOrderRow[], label: string) => {
    for (const row of rows) {
      if (row?.id) byId.set(row.id, row)
    }
  }

  try {
    const byProfile = await pb.collection("orders").getFullList<ReferredOrderRow>({
      filter: `affiliate_profile = "${pid}"`,
      sort: "-created",
    })
    merge(byProfile, "affiliate_profile")
  } catch (err) {
    errors.push(`affiliate_profile: ${String((err as { message?: string })?.message || err)}`)
  }

  const code = referralCode.trim()
  if (code) {
    const variants = [...new Set([code, code.toUpperCase(), code.toLowerCase()])]
    for (const variant of variants) {
      try {
        const byCode = await pb.collection("orders").getFullList<ReferredOrderRow>({
          filter: `affiliate_referral_code = "${escapeFilterValue(variant)}"`,
          sort: "-created",
        })
        merge(byCode, `affiliate_referral_code:${variant}`)
      } catch (err) {
        const msg = String((err as { message?: string })?.message || err)
        if (!errors.some((e) => e.includes("affiliate_referral_code"))) {
          errors.push(`affiliate_referral_code: ${msg}`)
        }
      }
    }
  }

  return { orders: [...byId.values()], errors }
}

/** Semua pesanan yang punya affiliate_profile atau kode referral (untuk sinkron ledger admin). */
export async function fetchAllOrdersWithAffiliateAttribution(
  pb: PocketBase
): Promise<ReferredOrderRow[]> {
  const byId = new Map<string, ReferredOrderRow>()

  const merge = (rows: ReferredOrderRow[]) => {
    for (const row of rows) {
      if (row?.id) byId.set(row.id, row)
    }
  }

  try {
    const byProfile = await pb.collection("orders").getFullList<ReferredOrderRow>({
      filter: 'affiliate_profile != ""',
      sort: "-created",
    })
    merge(byProfile)
  } catch {
    /* koleksi/field belum ada */
  }

  try {
    const byCode = await pb.collection("orders").getFullList<ReferredOrderRow>({
      filter: 'affiliate_referral_code != ""',
      sort: "-created",
    })
    merge(byCode)
  } catch {
    /* ignore */
  }

  return [...byId.values()]
}

export type AffiliateDashboardDiagnostics = {
  profileId: string
  referralCode: string
  totalReferredOrders: number
  paidOrders: number
  pendingPaymentOrders: number
  ledgerRows: number
  clickRows: number
  orderFetchErrors: string[]
}
