import type PocketBase from "pocketbase"
import { AFFILIATE_COLLECTIONS } from "@/lib/affiliate"
import { B2B_COLLECTIONS } from "@/lib/b2b"

export type PartnerConflict = "affiliate" | "b2b" | null

/** Satu akun tidak boleh affiliate + B2B. */
export async function detectPartnerConflict(
  pb: PocketBase,
  userId: string,
): Promise<PartnerConflict> {
  const user = await pb.collection("users").getOne<{ role?: string }>(userId).catch(() => null)
  const role = String(user?.role || "").toLowerCase()

  if (role === "affiliate") return "affiliate"
  if (role === "reseller") return "b2b"

  const [affProfile, b2bProfile, affPending, b2bPending] = await Promise.all([
    pb
      .collection(AFFILIATE_COLLECTIONS.profiles)
      .getList(1, 1, { filter: `user = "${userId}" && status = "active"` })
      .catch(() => ({ items: [] })),
    pb
      .collection(B2B_COLLECTIONS.profiles)
      .getList(1, 1, { filter: `user = "${userId}" && status = "active"` })
      .catch(() => ({ items: [] })),
    pb
      .collection(AFFILIATE_COLLECTIONS.applications)
      .getList(1, 1, { filter: `user = "${userId}" && status = "pending"` })
      .catch(() => ({ items: [] })),
    pb
      .collection(B2B_COLLECTIONS.applications)
      .getList(1, 1, { filter: `user = "${userId}" && status = "pending"` })
      .catch(() => ({ items: [] })),
  ])

  if (affProfile.items.length > 0 || affPending.items.length > 0) {
    return "affiliate"
  }

  if (b2bProfile.items.length > 0 || b2bPending.items.length > 0) {
    return "b2b"
  }

  return null
}

export function conflictMessage(conflict: PartnerConflict, lang: "ID" | "EN"): string | null {
  if (!conflict) return null
  if (conflict === "affiliate") {
    return lang === "EN"
      ? "This account is registered as an Affiliate. B2B partner registration is not available for the same account."
      : "Akun ini terdaftar sebagai Affiliate. Pendaftaran Mitra B2B tidak tersedia untuk akun yang sama."
  }
  return lang === "EN"
    ? "This account is registered as a B2B partner. Affiliate registration is not available for the same account."
    : "Akun ini terdaftar sebagai Mitra B2B. Pendaftaran Affiliate tidak tersedia untuk akun yang sama."
}
