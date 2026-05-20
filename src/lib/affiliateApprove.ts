import type PocketBase from "pocketbase"
import { createUserNotification } from "@/lib/notifications"
import {
  AFFILIATE_COLLECTIONS,
  generateReferralCode,
  type AffiliateApplication,
  type AffiliatePayoutTerms,
  type AffiliateProfile,
} from "@/lib/affiliate"

/** Setujui pengajuan: update status, buat profil affiliate, set role user. */
export async function approveAffiliateApplication(
  pb: PocketBase,
  app: AffiliateApplication,
  terms: AffiliatePayoutTerms | null
) {
  if (!app.user) throw new Error("Pengajuan tanpa user terkait")

  const user = await pb.collection("users").getOne<{ name?: string; email?: string }>(app.user)
  const code = generateReferralCode(user.name || app.full_name)

  await pb.collection(AFFILIATE_COLLECTIONS.applications).update(app.id, {
    status: "approved",
    reviewed_at: new Date().toISOString(),
  })

  const existing = await pb
    .collection(AFFILIATE_COLLECTIONS.profiles)
    .getList<AffiliateProfile>(1, 1, { filter: `user = "${app.user}"` })
    .catch(() => ({ items: [] as AffiliateProfile[] }))

  const bankPayload = {
    bank_name: app.bank_name?.trim() || "",
    bank_account_number: app.bank_account_number?.trim() || "",
    bank_account_holder:
      app.bank_account_holder?.trim() || app.full_name?.trim() || user.name || "",
  }

  if (!existing.items[0]) {
    await pb.collection(AFFILIATE_COLLECTIONS.profiles).create({
      user: app.user,
      referral_code: code,
      status: "active",
      display_name: app.full_name || user.name,
      phone: app.phone,
      ...bankPayload,
      payout_terms_status: "pending",
      payout_terms_version: terms?.version ?? 1,
      approved_at: new Date().toISOString(),
    })
  } else {
    await pb.collection(AFFILIATE_COLLECTIONS.profiles).update(existing.items[0].id, bankPayload)
  }

  await pb.collection("users").update(app.user, { role: "affiliate" })

  await createUserNotification({
    user_id: app.user,
    title: "Pengajuan affiliate disetujui",
    message: `Selamat! Pengajuan affiliate Anda disetujui. Kode referral: ${code}. Buka portal affiliate untuk mulai promosi.`,
    type: "affiliate",
    link: "/affiliate",
  })

  return code
}
