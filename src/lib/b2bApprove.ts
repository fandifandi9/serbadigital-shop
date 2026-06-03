import type PocketBase from "pocketbase"
import { createUserNotification } from "@/lib/notifications"
import { B2B_COLLECTIONS, type B2bApplication } from "@/lib/b2b"

export async function approveB2bApplication(
  pb: PocketBase,
  app: B2bApplication,
  tierId: string,
) {
  if (!app.user) throw new Error("Pengajuan tanpa user")
  if (!tierId?.trim()) throw new Error("Tier wajib dipilih")

  const tier = await pb.collection(B2B_COLLECTIONS.tiers).getOne(tierId)

  await pb.collection(B2B_COLLECTIONS.applications).update(app.id, {
    status: "approved",
    tier: tierId,
    reviewed_at: new Date().toISOString(),
  })

  const existing = await pb
    .collection(B2B_COLLECTIONS.profiles)
    .getList(1, 1, { filter: `user = "${app.user}"` })
    .catch(() => ({ items: [] as { id: string }[] }))

  const profilePayload = {
    user: app.user,
    tier: tierId,
    company_name: app.company_name?.trim() || "",
    phone: app.phone?.trim() || "",
    city: app.city?.trim() || "",
    status: "active",
    approved_at: new Date().toISOString(),
  }

  if (!existing.items[0]) {
    await pb.collection(B2B_COLLECTIONS.profiles).create(profilePayload)
  } else {
    await pb.collection(B2B_COLLECTIONS.profiles).update(existing.items[0].id, profilePayload)
  }

  await pb.collection("users").update(app.user, { role: "reseller" })

  await createUserNotification({
    user_id: app.user,
    title: "Mitra B2B disetujui",
    message: `Pengajuan mitra B2B Anda disetujui. Tier: ${tier.name}. Buka katalog harga mitra untuk melihat daftar produk.`,
    type: "info",
    link: "/b2b/catalog",
  })

  return tier.name
}

export async function rejectB2bApplication(pb: PocketBase, appId: string, adminNote?: string) {
  await pb.collection(B2B_COLLECTIONS.applications).update(appId, {
    status: "rejected",
    admin_note: adminNote?.trim() || "",
    reviewed_at: new Date().toISOString(),
  })
}
