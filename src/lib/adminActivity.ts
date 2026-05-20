import { pb, pocketBaseAuthorizationHeader } from "@/lib/pocketbase"

export const ADMIN_ACTIVITY_COLLECTION = "admin_activity_notifications"

export type AdminActivityType =
  | "affiliate_application"
  | "order_created"
  | "payment_proof"
  | "discussion"
  | "info"

export type AdminActivity = {
  id: string
  type?: AdminActivityType | string
  title?: string
  message?: string
  link?: string
  ref_id?: string
  is_read?: boolean
  created?: string
}

export const ADMIN_ACTIVITY_CHANGED_EVENT = "admin-activity-changed"

export async function fetchAdminActivities(limit = 50): Promise<AdminActivity[]> {
  try {
    return await pb.collection(ADMIN_ACTIVITY_COLLECTION).getFullList<AdminActivity>({
      sort: "-created",
      ...(limit > 0 ? {} : {}),
    })
  } catch {
    return []
  }
}

export async function countUnreadAdminActivities(): Promise<number> {
  try {
    const res = await pb.collection(ADMIN_ACTIVITY_COLLECTION).getList<AdminActivity>(1, 1, {
      filter: "is_read = false",
    })
    return res.totalItems ?? 0
  } catch {
    return 0
  }
}

export async function markAdminActivityRead(id: string) {
  await pb.collection(ADMIN_ACTIVITY_COLLECTION).update(id, { is_read: true })
}

export async function markAllAdminActivitiesRead() {
  const rows = await pb.collection(ADMIN_ACTIVITY_COLLECTION).getFullList<AdminActivity>({
    filter: "is_read = false",
  })
  for (const row of rows) {
    await pb.collection(ADMIN_ACTIVITY_COLLECTION).update(row.id, { is_read: true })
  }
}

export function dispatchAdminActivityChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(ADMIN_ACTIVITY_CHANGED_EVENT))
  }
}

/** Client → API route (server menulis ke PocketBase). */
export async function notifyAdminActivity(payload: {
  type: AdminActivityType
  title: string
  message: string
  link?: string
  ref_id?: string
}) {
  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" }
    const auth = pocketBaseAuthorizationHeader()
    if (auth) headers.Authorization = auth

    await fetch("/api/admin/activity", {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    })
    dispatchAdminActivityChanged()
  } catch {
    /* non-blocking */
  }
}

export function activityTypeLabel(type: string | undefined, en = false): string {
  const t = String(type || "")
  const map: Record<string, [string, string]> = {
    affiliate_application: ["Affiliate application", "Pengajuan affiliate"],
    order_created: ["New order", "Pesanan baru"],
    payment_proof: ["Payment proof", "Bukti pembayaran"],
    discussion: ["Discussion", "Diskusi produk"],
    info: ["Info", "Info"],
  }
  const row = map[t] || [t, t]
  return en ? row[0] : row[1]
}
