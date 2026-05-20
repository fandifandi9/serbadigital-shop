import type { AffiliateApplication, AffiliateProfile } from "@/lib/affiliate"
import { resolveAffiliatePayoutBank } from "@/lib/affiliatePayoutBank"

export type AffiliateApplicationDisplay = {
  formName: string
  accountName: string
  displayTitle: string
  email: string
  phone: string
  city: string
  payoutBank: ReturnType<typeof resolveAffiliatePayoutBank>
  hasPayoutBank: boolean
}

export function resolveAffiliateApplicationDisplay(
  application: AffiliateApplication,
  profile?: AffiliateProfile | null
): AffiliateApplicationDisplay {
  const accountName =
    application.expand?.user?.name?.trim() ||
    profile?.display_name?.trim() ||
    profile?.expand?.user?.name?.trim() ||
    ""

  const formName = application.full_name?.trim() || accountName || "—"

  const email =
    application.application_email?.trim() ||
    application.expand?.user?.email?.trim() ||
    profile?.expand?.user?.email?.trim() ||
    ""

  const phone = application.phone?.trim() || profile?.phone?.trim() || ""
  const city = application.city?.trim() || ""
  const payoutBank = resolveAffiliatePayoutBank(application, profile)

  const displayTitle =
    formName && accountName && formName !== accountName ? formName : formName || accountName || "—"

  return {
    formName: formName || "—",
    accountName: accountName || formName || "—",
    displayTitle,
    email: email || "—",
    phone: phone || "—",
    city,
    payoutBank,
    hasPayoutBank: Boolean(payoutBank.bankName || payoutBank.accountNumber),
  }
}

/** Tujuan link notifikasi affiliate untuk pengguna. */
export function affiliateNotificationLink(title?: string, message?: string): string {
  const t = String(title || "").toLowerCase()
  const m = String(message || "").toLowerCase()
  if (t.includes("ditolak") || m.includes("ditolak") || t.includes("belum disetujui")) {
    return "/affiliate/apply"
  }
  if (t.includes("disetujui") && !t.includes("belum")) {
    return "/affiliate"
  }
  return "/affiliate/apply"
}
