import type { AffiliateApplication, AffiliateProfile } from "@/lib/affiliate"

export type AffiliatePayoutBank = {
  bankName: string
  accountNumber: string
  accountHolder: string
}

/** Data rekening untuk transfer komisi (dari pengajuan atau profil). */
export function resolveAffiliatePayoutBank(
  application?: AffiliateApplication | null,
  profile?: AffiliateProfile | null
): AffiliatePayoutBank {
  const bankName = String(application?.bank_name || profile?.bank_name || "").trim()
  const accountNumber = String(
    application?.bank_account_number || profile?.bank_account_number || ""
  ).trim()
  const accountHolder = String(
    application?.bank_account_holder ||
      profile?.bank_account_holder ||
      application?.full_name ||
      profile?.display_name ||
      ""
  ).trim()

  return { bankName, accountNumber, accountHolder }
}

export function formatPayoutBankLine(bank: AffiliatePayoutBank): string {
  if (!bank.bankName && !bank.accountNumber) return ""
  const parts = [bank.bankName, bank.accountNumber].filter(Boolean)
  return parts.join(" · ")
}
