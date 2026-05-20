import { pb, PB_URL, pocketBaseAuthorizationHeader } from "@/lib/pocketbase"

/**
 * PocketBase — buat koleksi berikut (API Rules: sesuaikan dengan auth Anda).
 *
 * affiliate_applications
 *   user (relation users, required)
 *   full_name, phone, city, reason (text)
 *   social_instagram, social_tiktok, social_youtube, social_facebook,
 *   social_whatsapp, social_telegram, social_website (text)
 *   social_media (text, legacy)
 *   follower_count (number), content_niche (text)
 *   application_email (text), bank_name, bank_account_number, bank_account_holder (text)
 *   status: pending | approved | rejected
 *   admin_note, reviewed_at, reviewed_by (relation users)
 *
 * admin_activity_notifications
 *   type, title, message, link, ref_id, is_read (bool)
 *
 * affiliate_profiles
 *   user (relation users, required, unique)
 *   referral_code (text, unique)
 *   status: active | suspended
 *   display_name, phone
 *   bank_name, bank_account_number, bank_account_holder (text) — salin dari pengajuan saat disetujui
 *   payout_terms_status: pending | accepted
 *   payout_terms_version (number)
 *   payout_terms_accepted_at (date)
 *   approved_at, approved_by (relation users)
 *
 * affiliate_commission_rules (admin: publikasi + komisi per produk)
 *   product (relation products, required)
 *   commission_type: percent | fixed
 *   commission_value (number)
 *   is_active (bool) — true = dipublikasikan ke katalog affiliate (semua affiliate bisa lihat)
 *
 * affiliate_product_picks (affiliate memilih produk untuk dipromosikan)
 *   affiliate (relation affiliate_profiles, required)
 *   product (relation products, required)
 *
 * affiliate_payout_terms
 *   version (number), title, content (editor/text)
 *   min_payout (number), payout_cycle (text: weekly|biweekly|monthly)
 *   hold_days (number), is_current (bool)
 *
 * affiliate_commissions (ledger)
 *   affiliate (relation affiliate_profiles), order (relation orders), product (relation products)
 *   sale_amount, commission_amount
 *   status: pending | confirmed | paid | cancelled
 *
 * affiliate_clicks (kunjungan link ?ref=)
 *   affiliate (relation affiliate_profiles), product (relation products, optional)
 *   referral_code (text), path (text)
 *   API create: admin/server only — lihat /api/affiliate/track-visit
 *
 * affiliate_payouts (riwayat transfer admin → affiliate)
 *   affiliate (relation affiliate_profiles), amount (number), commission_count (number)
 *   paid_at (date), note (text), status: completed | processing
 *
 * affiliate_commissions — tambahan opsional: confirmed_at, paid_at (date)
 *
 * orders (tambahan field)
 *   affiliate_profile (relation affiliate_profiles)
 *   affiliate_referral_code (text)
 */

export const AFFILIATE_COLLECTIONS = {
  applications: "affiliate_applications",
  profiles: "affiliate_profiles",
  rules: "affiliate_commission_rules",
  payoutTerms: "affiliate_payout_terms",
  ledger: "affiliate_commissions",
} as const

export type AffiliateApplicationStatus = "pending" | "approved" | "rejected"
export type AffiliateProfileStatus = "active" | "suspended"
export type PayoutTermsStatus = "pending" | "accepted"
export type CommissionType = "percent" | "fixed"

export type AffiliateApplication = {
  id: string
  user: string
  full_name?: string
  application_email?: string
  phone?: string
  city?: string
  social_media?: string
  social_instagram?: string
  social_tiktok?: string
  social_youtube?: string
  social_facebook?: string
  social_whatsapp?: string
  social_telegram?: string
  social_website?: string
  reason?: string
  follower_count?: number
  content_niche?: string
  bank_name?: string
  bank_account_number?: string
  bank_account_holder?: string
  status?: AffiliateApplicationStatus
  admin_note?: string
  reviewed_at?: string
  reviewed_by?: string
  created?: string
  expand?: { user?: { id?: string; name?: string; email?: string } }
}

export type AffiliateProfile = {
  id: string
  user: string
  referral_code?: string
  status?: AffiliateProfileStatus
  display_name?: string
  phone?: string
  bank_name?: string
  bank_account_number?: string
  bank_account_holder?: string
  payout_terms_status?: PayoutTermsStatus
  payout_terms_version?: number
  payout_terms_accepted_at?: string
  approved_at?: string
  approved_by?: string
  expand?: { user?: { id?: string; name?: string; email?: string } }
}

export type AffiliateCommissionRule = {
  id: string
  product: string
  commission_type?: CommissionType
  commission_value?: number
  is_active?: boolean
  promo_title?: string
  promo_copy?: string
  promo_image?: string
  promo_link?: string
  expand?: {
    product?: {
      id?: string
      name_id?: string
      name_en?: string
      price?: number
      image?: string[]
    }
  }
}

export type AffiliatePayoutTerms = {
  id: string
  version?: number
  title?: string
  content?: string
  min_payout?: number
  payout_cycle?: string
  hold_days?: number
  is_current?: boolean
}

export type AffiliateCommissionLedger = {
  id: string
  affiliate?: string
  order?: string
  product?: string
  sale_amount?: number
  commission_amount?: number
  status?: "pending" | "confirmed" | "paid" | "cancelled"
  confirmed_at?: string
  paid_at?: string
  created?: string
  expand?: {
    product?: { id?: string; name_id?: string; name_en?: string; image?: string[]; price?: number }
    order?: {
      id?: string
      order_number?: string
      name?: string
      expand?: { user?: { name?: string } }
    }
  }
}

export function generateReferralCode(name?: string): string {
  const base = String(name || "SB")
    .replace(/[^a-zA-Z0-9]/g, "")
    .slice(0, 4)
    .toUpperCase() || "SB"
  const suffix = Math.random().toString(36).slice(2, 8).toUpperCase()
  return `${base}${suffix}`
}

export function affiliateReferralUrl(referralCode: string, productId?: string): string {
  const origin =
    typeof window !== "undefined" ? window.location.origin : process.env.NEXT_PUBLIC_SITE_URL || ""
  const ref = encodeURIComponent(referralCode.trim())
  if (productId) return `${origin}/products/${productId}?ref=${ref}`
  return `${origin}/products?ref=${ref}`
}

export function formatCommissionLabel(
  type: CommissionType | undefined,
  value: number,
  lang: "ID" | "EN" = "ID"
): string {
  const v = Math.max(0, Number(value) || 0)
  if (type === "fixed") {
    return lang === "EN" ? `Rp ${v.toLocaleString("id-ID")} / sale` : `Rp ${v.toLocaleString("id-ID")} / penjualan`
  }
  return lang === "EN" ? `${v}% per sale` : `${v}% per penjualan`
}

export function estimateCommissionAmount(
  price: number,
  type: CommissionType | undefined,
  value: number
): number {
  const p = Math.max(0, Number(price) || 0)
  const v = Math.max(0, Number(value) || 0)
  if (type === "fixed") return v
  return Math.round((p * v) / 100)
}

export function promoImageUrl(rule: AffiliateCommissionRule): string {
  const file = rule.promo_image?.trim()
  if (!file) return ""
  return `${PB_URL}/api/files/${AFFILIATE_COLLECTIONS.rules}/${rule.id}/${file}`
}

export async function fetchCurrentPayoutTerms(): Promise<AffiliatePayoutTerms | null> {
  try {
    const list = await pb
      .collection(AFFILIATE_COLLECTIONS.payoutTerms)
      .getList<AffiliatePayoutTerms>(1, 1, {
        filter: "is_current = true",
        sort: "-version",
      })
    return list.items[0] ?? null
  } catch {
    return null
  }
}

export async function fetchAffiliateProfileByUser(userId: string): Promise<AffiliateProfile | null> {
  try {
    const list = await pb.collection(AFFILIATE_COLLECTIONS.profiles).getList<AffiliateProfile>(1, 1, {
      filter: `user = "${userId}"`,
    })
    return list.items[0] ?? null
  } catch {
    return null
  }
}

export async function fetchUserApplicationHistory(userId: string): Promise<AffiliateApplication[]> {
  try {
    return await pb.collection(AFFILIATE_COLLECTIONS.applications).getFullList<AffiliateApplication>({
      filter: `user = "${userId}"`,
      sort: "-created",
    })
  } catch {
    return []
  }
}

export async function fetchPendingApplication(userId: string): Promise<AffiliateApplication | null> {
  try {
    const list = await pb.collection(AFFILIATE_COLLECTIONS.applications).getList<AffiliateApplication>(1, 1, {
      filter: `user = "${userId}" && status = "pending"`,
      sort: "-created",
    })
    return list.items[0] ?? null
  } catch {
    return null
  }
}

/** Aturan komisi yang admin publikasikan ke program affiliate. */
export async function fetchPublishedCommissionRules(): Promise<AffiliateCommissionRule[]> {
  try {
    return await pb.collection(AFFILIATE_COLLECTIONS.rules).getFullList<AffiliateCommissionRule>({
      filter: "is_active = true",
      expand: "product",
      sort: "-updated",
    })
  } catch {
    return []
  }
}

/** @deprecated gunakan fetchPublishedCommissionRules */
export const fetchActiveCommissionRules = fetchPublishedCommissionRules

export async function fetchAffiliateLedger(affiliateProfileId: string): Promise<AffiliateCommissionLedger[]> {
  try {
    return await pb.collection(AFFILIATE_COLLECTIONS.ledger).getFullList<AffiliateCommissionLedger>({
      filter: `affiliate = "${affiliateProfileId}"`,
      sort: "-created",
      expand: "product,order",
    })
  } catch {
    return []
  }
}

export type AffiliateDashboardApiData = {
  ledger: AffiliateCommissionLedger[]
  pickedProductIds: string[]
  clicks: { totalClicks: number; byProduct: Record<string, number> }
  referredSummary: {
    paidOrderCount: number
    pendingPaymentCount: number
    soldByProduct: Record<string, number>
    earnedByProduct: Record<string, number>
    awaitingPaymentSoldByProduct: Record<string, number>
  }
  referredOrders: import("@/lib/affiliateReferredSales").ReferredOrderRow[]
  payouts: import("@/lib/affiliatePayouts").AffiliatePayout[]
  diagnostics?: import("@/lib/affiliateOrderFetch").AffiliateDashboardDiagnostics
  loadError?: string
}

/** Muat ledger + klik + penjualan referral lewat API server (hindari 403 rule PB di client). */
export async function fetchAffiliateDashboardData(): Promise<AffiliateDashboardApiData | null> {
  const auth = pocketBaseAuthorizationHeader()
  if (!auth) {
    return {
      ledger: [],
      pickedProductIds: [],
      clicks: { totalClicks: 0, byProduct: {} },
      referredSummary: {
        paidOrderCount: 0,
        pendingPaymentCount: 0,
        soldByProduct: {},
        earnedByProduct: {},
        awaitingPaymentSoldByProduct: {},
      },
      referredOrders: [],
      payouts: [],
      loadError: "Silakan login ulang.",
    }
  }
  try {
    const res = await fetch("/api/affiliate/dashboard", {
      headers: { Authorization: auth },
      cache: "no-store",
    })
    const data = (await res.json()) as AffiliateDashboardApiData & {
      ok?: boolean
      error?: string
    }
    if (!res.ok) {
      return {
        ledger: [],
        pickedProductIds: [],
        clicks: { totalClicks: 0, byProduct: {} },
        referredSummary: {
          paidOrderCount: 0,
          pendingPaymentCount: 0,
          soldByProduct: {},
          earnedByProduct: {},
          awaitingPaymentSoldByProduct: {},
        },
        referredOrders: [],
        payouts: [],
        loadError: data.error || `Gagal memuat dashboard (${res.status})`,
      }
    }
    return {
      ledger: data.ledger || [],
      pickedProductIds: data.pickedProductIds || [],
      clicks: data.clicks || { totalClicks: 0, byProduct: {} },
      referredSummary: data.referredSummary || {
        paidOrderCount: 0,
        pendingPaymentCount: 0,
        soldByProduct: {},
        earnedByProduct: {},
        awaitingPaymentSoldByProduct: {},
      },
      referredOrders: data.referredOrders || [],
      payouts: data.payouts || [],
      diagnostics: data.diagnostics,
    }
  } catch {
    return {
      ledger: [],
      pickedProductIds: [],
      clicks: { totalClicks: 0, byProduct: {} },
      referredSummary: {
        paidOrderCount: 0,
        pendingPaymentCount: 0,
        soldByProduct: {},
        earnedByProduct: {},
        awaitingPaymentSoldByProduct: {},
      },
      referredOrders: [],
      payouts: [],
      loadError: "Koneksi dashboard gagal.",
    }
  }
}

export function ledgerStatusLabel(
  status: AffiliateCommissionLedger["status"],
  lang: "ID" | "EN" = "ID"
): string {
  const s = status || "pending"
  const map: Record<string, [string, string]> = {
    pending: ["Menunggu", "Pending"],
    confirmed: ["Disetujui", "Approved"],
    paid: ["Dibayar", "Paid"],
    cancelled: ["Dibatalkan", "Cancelled"],
  }
  const row = map[s] || map.pending
  return lang === "EN" ? row[1] : row[0]
}

export function ledgerStatusClass(status: AffiliateCommissionLedger["status"]): string {
  const s = status || "pending"
  if (s === "confirmed") return "text-emerald-600"
  if (s === "paid") return "text-slate-500"
  if (s === "cancelled") return "text-slate-400"
  return "text-amber-600"
}

/** Badge pill seperti mockup dashboard. */
export function ledgerStatusBadgeClass(status: AffiliateCommissionLedger["status"]): string {
  const s = status || "pending"
  if (s === "confirmed") return "bg-emerald-100 text-emerald-700"
  if (s === "paid") return "bg-slate-100 text-slate-600"
  if (s === "cancelled") return "bg-slate-100 text-slate-400"
  return "bg-amber-100 text-amber-700"
}

export function payoutCycleLabel(cycle: string | undefined, lang: "ID" | "EN"): string {
  const c = String(cycle || "monthly").toLowerCase()
  if (lang === "EN") {
    if (c === "weekly") return "Weekly"
    if (c === "biweekly") return "Every 2 weeks"
    return "Monthly"
  }
  if (c === "weekly") return "Mingguan"
  if (c === "biweekly") return "Dua minggu sekali"
  return "Bulanan"
}
