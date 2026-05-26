/** Utilitas voucher toko — dipakai home, produk, keranjang. */

export type VoucherRecord = {
  id: string
  code?: string
  title?: string
  description?: string
  is_active?: boolean
  is_public?: boolean
  starts_at?: string
  ends_at?: string
  quota_total?: number
  quota_used?: number
  per_user_limit?: number
  min_subtotal?: number
  benefit_scope?: "price" | "shipping" | string
  target_scope?: "all" | "product" | string
  target_product_ids?: string
  discount_type?: "percent" | "nominal" | string
  discount_value?: number
  max_discount?: number
}

export type VoucherBenefitScope = "price" | "shipping"

export const formatVoucherCurrency = (value?: number) =>
  `Rp ${(Math.max(0, Number(value) || 0)).toLocaleString("id-ID")}`

export function parseVoucherMs(value?: string): number | null {
  const raw = String(value || "").trim()
  if (!raw) return null
  let ms = Date.parse(raw)
  if (!Number.isFinite(ms)) {
    const normalized = raw.includes("T") ? raw : raw.replace(/^(\d{4}-\d{2}-\d{2})\s+/, "$1T")
    ms = Date.parse(normalized)
  }
  return Number.isFinite(ms) ? ms : null
}

export function benefitScopeOf(v: VoucherRecord): VoucherBenefitScope {
  return String(v.benefit_scope || "price").toLowerCase() === "shipping" ? "shipping" : "price"
}

export function isVoucherPublic(v: VoucherRecord): boolean {
  return v.is_public !== false
}

export function isVoucherQuotaExhausted(v: VoucherRecord): boolean {
  const total = Math.max(0, Number(v.quota_total) || 0)
  if (total <= 0) return false
  const used = Math.max(0, Number(v.quota_used) || 0)
  return used >= total
}

export function voucherQuotaRemaining(v: VoucherRecord): number | null {
  const total = Math.max(0, Number(v.quota_total) || 0)
  if (total <= 0) return null
  const used = Math.max(0, Number(v.quota_used) || 0)
  return Math.max(0, total - used)
}

export function isVoucherAvailable(v: VoucherRecord, nowMs = Date.now()): boolean {
  if (!v.is_active) return false
  const ends = parseVoucherMs(v.ends_at)
  if (ends && nowMs > ends) return false
  if (isVoucherQuotaExhausted(v)) return false
  return true
}

export function isVoucherStarted(v: VoucherRecord, nowMs = Date.now()): boolean {
  const starts = parseVoucherMs(v.starts_at)
  return !starts || nowMs >= starts
}

export function getTargetProductIds(v: VoucherRecord): string[] {
  return String(v.target_product_ids || "")
    .split(/[,;\n]/)
    .map((x) => x.trim())
    .filter(Boolean)
}

export function voucherAppliesToProduct(v: VoucherRecord, productId: string): boolean {
  const scope = String(v.target_scope || "all").toLowerCase()
  if (scope !== "product") return true
  const ids = getTargetProductIds(v)
  if (ids.length === 0) return false
  return ids.includes(String(productId).trim())
}

export function formatVoucherDiscountLabel(v: VoucherRecord, lang: "EN" | "ID"): string {
  const type = String(v.discount_type || "nominal").toLowerCase()
  const value = Math.max(0, Number(v.discount_value) || 0)
  const maxD = Math.max(0, Number(v.max_discount) || 0)

  if (benefitScopeOf(v) === "shipping") {
    if (type === "percent" && value >= 100) {
      return lang === "EN" ? "Free shipping" : "Gratis ongkir"
    }
    if (type === "percent") {
      return lang === "EN" ? `${value}% off shipping` : `Ongkir -${value}%`
    }
    return lang === "EN" ? `${formatVoucherCurrency(value)} off shipping` : `Ongkir hemat ${formatVoucherCurrency(value)}`
  }

  if (type === "percent") {
    const cap = maxD > 0 ? (lang === "EN" ? ` (max ${formatVoucherCurrency(maxD)})` : ` (maks ${formatVoucherCurrency(maxD)})`) : ""
    return lang === "EN" ? `${value}% off${cap}` : `Diskon ${value}%${cap}`
  }
  return lang === "EN" ? `${formatVoucherCurrency(value)} off` : `Potongan ${formatVoucherCurrency(value)}`
}

export function formatVoucherMinSpend(v: VoucherRecord, lang: "EN" | "ID"): string | null {
  const min = Math.max(0, Number(v.min_subtotal) || 0)
  if (min <= 0) return null
  return lang === "EN" ? `Min. spend ${formatVoucherCurrency(min)}` : `Min. belanja ${formatVoucherCurrency(min)}`
}

export function formatVoucherQuotaLabel(v: VoucherRecord, lang: "EN" | "ID"): string | null {
  const remaining = voucherQuotaRemaining(v)
  if (remaining === null) return null
  if (remaining <= 0) return lang === "EN" ? "Sold out" : "Habis"
  return lang === "EN" ? `${remaining} left` : `Sisa ${remaining}`
}

export function formatVoucherEndsAt(v: VoucherRecord, lang: "EN" | "ID"): string | null {
  const ends = parseVoucherMs(v.ends_at)
  if (!ends) return null
  const d = new Date(ends)
  const label = d.toLocaleDateString(lang === "EN" ? "en-US" : "id-ID", {
    day: "numeric",
    month: "short",
  })
  return lang === "EN" ? `Until ${label}` : `Hingga ${label}`
}

export function formatVoucherStartsAt(v: VoucherRecord, lang: "EN" | "ID"): string | null {
  const starts = parseVoucherMs(v.starts_at)
  if (!starts) return null
  const d = new Date(starts)
  const label = d.toLocaleString(lang === "EN" ? "en-US" : "id-ID", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  })
  return lang === "EN" ? `Starts ${label}` : `Mulai ${label}`
}

export function partitionPublicVouchers(rows: VoucherRecord[], nowMs = Date.now()) {
  const publicRows = rows.filter(isVoucherPublic).filter((v) => isVoucherAvailable(v, nowMs))
  const active = publicRows.filter((v) => isVoucherStarted(v, nowMs))
  const upcoming = publicRows.filter((v) => !isVoucherStarted(v, nowMs))
  return { active, upcoming, all: publicRows }
}

export function vouchersForProduct(rows: VoucherRecord[], productId: string, nowMs = Date.now()) {
  const { active } = partitionPublicVouchers(rows, nowMs)
  return active.filter((v) => voucherAppliesToProduct(v, productId))
}

/** Kartu dengan diskon terbesar (perkiraan) di depan. */
export function sortVouchersByImpact(rows: VoucherRecord[]): VoucherRecord[] {
  return [...rows].sort((a, b) => {
    const score = (v: VoucherRecord) => {
      const type = String(v.discount_type || "nominal").toLowerCase()
      const val = Number(v.discount_value) || 0
      if (type === "percent") return val * 1000
      return val
    }
    return score(b) - score(a)
  })
}

export const VOUCHER_CARD_THEMES = [
  {
    shell: "from-violet-600 via-fuchsia-600 to-rose-500",
    glow: "shadow-fuchsia-500/25",
    chip: "bg-white/20 text-white",
    accent: "text-white/90",
  },
  {
    shell: "from-slate-900 via-slate-800 to-emerald-700",
    glow: "shadow-emerald-500/20",
    chip: "bg-emerald-400/20 text-emerald-50",
    accent: "text-emerald-100/90",
  },
  {
    shell: "from-amber-500 via-orange-500 to-rose-600",
    glow: "shadow-orange-500/25",
    chip: "bg-white/20 text-white",
    accent: "text-amber-50/90",
  },
  {
    shell: "from-cyan-600 via-blue-600 to-indigo-700",
    glow: "shadow-blue-500/25",
    chip: "bg-white/20 text-white",
    accent: "text-sky-100/90",
  },
] as const

export function themeForVoucher(v: VoucherRecord, index: number) {
  if (benefitScopeOf(v) === "shipping") {
    return VOUCHER_CARD_THEMES[3]
  }
  return VOUCHER_CARD_THEMES[index % VOUCHER_CARD_THEMES.length]
}
