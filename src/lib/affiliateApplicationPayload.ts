import type { AffiliateApplyFormValues } from "@/components/affiliate/AffiliateApplyForm"
import { socialPayloadFromForm } from "@/lib/affiliateSocial"

export function buildApplicationCreatePayload(
  userId: string,
  values: AffiliateApplyFormValues
): Record<string, unknown> {
  const followers = Number(values.followerCount.replace(/\D/g, "")) || 0
  return {
    user: userId,
    full_name: values.fullName.trim(),
    application_email: values.email.trim(),
    phone: values.phone.trim(),
    city: values.city.trim(),
    reason: values.reason.trim(),
    follower_count: followers,
    content_niche: values.contentNiche,
    bank_name: values.bankName.trim(),
    bank_account_number: values.bankAccountNumber.trim(),
    bank_account_holder: values.bankAccountHolder.trim() || values.fullName.trim(),
    status: "pending",
    ...socialPayloadFromForm(values.social),
  }
}
