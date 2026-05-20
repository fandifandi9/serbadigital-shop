/**
 * Spesifikasi koleksi PocketBase untuk program affiliate.
 * Salin field & API rules ke PocketBase Admin → Collections.
 */

export const PB_AFFILIATE_ORDERS_EXTRA_FIELDS = [
  { name: "affiliate_profile", type: "relation", collection: "affiliate_profiles", maxSelect: 1 },
  { name: "affiliate_referral_code", type: "text", max: 32 },
] as const

/** @id = @request.auth.id */
export const PB_API_RULES = {
  affiliate_applications_note:
    "Field: follower_count (number), content_niche (text), bank_name, bank_account_number, bank_account_holder (text). Admin create via API server jika rule create user-only.",
  affiliate_applications: {
    list: `@request.auth.id != "" && (user = @request.auth.id || @request.auth.role = "admin")`,
    view: `@request.auth.id != "" && (user = @request.auth.id || @request.auth.role = "admin")`,
    create: `@request.auth.id != "" && user = @request.auth.id && status = "pending"`,
    update: `@request.auth.role = "admin"`,
    delete: `@request.auth.role = "admin"`,
  },
  affiliate_profiles: {
    list: `@request.auth.id != "" && (user = @request.auth.id || @request.auth.role = "admin")`,
    view: `@request.auth.id != "" && (user = @request.auth.id || @request.auth.role = "admin")`,
    create: `@request.auth.role = "admin"`,
    update: `@request.auth.id != "" && (user = @request.auth.id || @request.auth.role = "admin")`,
    delete: `@request.auth.role = "admin"`,
  },
  affiliate_commission_rules: {
    list: `@request.auth.id != ""`,
    view: `@request.auth.id != ""`,
    create: `@request.auth.role = "admin"`,
    update: `@request.auth.role = "admin"`,
    delete: `@request.auth.role = "admin"`,
  },
  affiliate_product_picks_note:
    'Field wajib: affiliate (relation → affiliate_profiles, max 1), product (relation → products, max 1). Jangan pakai nama "products" kecuali disesuaikan di kode.',
  affiliate_product_picks: {
    list: `@request.auth.id != "" && (affiliate.user = @request.auth.id || @request.auth.role = "admin")`,
    view: `@request.auth.id != "" && (affiliate.user = @request.auth.id || @request.auth.role = "admin")`,
    create: `@request.auth.id != "" && affiliate.user = @request.auth.id`,
    update: `@request.auth.role = "admin"`,
    delete: `@request.auth.id != "" && (affiliate.user = @request.auth.id || @request.auth.role = "admin")`,
  },
  affiliate_payout_terms: {
    list: `@request.auth.id != ""`,
    view: `@request.auth.id != ""`,
    create: `@request.auth.role = "admin"`,
    update: `@request.auth.role = "admin"`,
    delete: `@request.auth.role = "admin"`,
  },
  affiliate_payouts: {
    list: `@request.auth.id != "" && (affiliate.user = @request.auth.id || @request.auth.role = "admin")`,
    view: `@request.auth.id != "" && (affiliate.user = @request.auth.id || @request.auth.role = "admin")`,
    create: `@request.auth.role = "admin"`,
    update: `@request.auth.role = "admin"`,
    delete: `@request.auth.role = "admin"`,
  },
  affiliate_clicks: {
    list: `@request.auth.id != "" && (affiliate.user = @request.auth.id || @request.auth.role = "admin")`,
    view: `@request.auth.id != "" && (affiliate.user = @request.auth.id || @request.auth.role = "admin")`,
    create: `@request.auth.role = "admin"`,
    update: `@request.auth.role = "admin"`,
    delete: `@request.auth.role = "admin"`,
  },
  affiliate_commissions: {
    /** Jika `affiliate.user` error di PB Anda, ganti List/View dengan baris fallback di bawah. */
    list: `@request.auth.id != "" && (affiliate.user = @request.auth.id || @request.auth.role = "admin")`,
    list_fallback: `@request.auth.id != "" && (@request.auth.role = "admin" || @request.auth.role = "affiliate")`,
    view: `@request.auth.id != "" && (affiliate.user = @request.auth.id || @request.auth.role = "admin")`,
    view_fallback: `@request.auth.id != "" && (@request.auth.role = "admin" || @request.auth.role = "affiliate")`,
    create: `@request.auth.role = "admin"`,
    update: `@request.auth.role = "admin"`,
    delete: `@request.auth.role = "admin"`,
  },
  admin_activity_notifications: {
    list: `@request.auth.role = "admin"`,
    view: `@request.auth.role = "admin"`,
    create: `@request.auth.role = "admin"`,
    update: `@request.auth.role = "admin"`,
    delete: `@request.auth.role = "admin"`,
  },
  orders_affiliate_note:
    "Tambahkan field affiliate_profile & affiliate_referral_code. Update rules create order jika perlu — lihat panduan di response user.",
} as const
