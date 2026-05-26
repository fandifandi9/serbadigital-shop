"use client"

import { pb } from "@/lib/pocketbase"

export type AccountNotification = {
  id: string
  user_id?: string
  title?: string
  message?: string
  type?: "info" | "voucher" | "order" | "shipping" | string
  link?: string
  is_read?: boolean
  created?: string
}

const COLLECTION = "account_notifications"

/** Dipanggil dari Navbar setelah notifikasi dibaca di halaman profil. */
export const ACCOUNT_NOTIFICATIONS_CHANGED_EVENT = "account-notifications-changed"

export function dispatchAccountNotificationsChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(ACCOUNT_NOTIFICATIONS_CHANGED_EVENT))
  }
}

export const markNotificationRead = async (notificationId: string) => {
  await pb.collection(COLLECTION).update(notificationId, { is_read: true })
}

export const createUserNotification = async (payload: {
  user_id: string
  title: string
  message: string
  type?: string
  link?: string
}) => {
  await pb.collection(COLLECTION).create({
    user_id: payload.user_id,
    title: payload.title,
    message: payload.message,
    type: payload.type || "info",
    link: payload.link || "",
    is_read: false,
  })
  dispatchAccountNotificationsChanged()
}

export const markAllNotificationsRead = async (userId: string) => {
  const rows = await pb.collection(COLLECTION).getFullList<AccountNotification>({
    filter: `user_id = "${userId}" && is_read = false`,
    sort: "-created",
  })
  for (const row of rows) {
    await pb.collection(COLLECTION).update(row.id, { is_read: true })
  }
}

/** Notifikasi "menunggu review" setelah submit affiliate. */
export function isAffiliatePendingReviewNotification(row: AccountNotification): boolean {
  const title = String(row.title || "").toLowerCase()
  if (title.includes("ditolak") || title.includes("belum disetujui")) return false
  if (title.includes("disetujui") && !title.includes("belum")) return false
  return (
    (row.type === "affiliate" || title.includes("affiliate")) &&
    (title.includes("diterima") || title.includes("received"))
  )
}

/** Satu kartu di UI — hindari 5 duplikat "Pengajuan affiliate diterima". */
export function dedupeNotificationsForDisplay(rows: AccountNotification[]): AccountNotification[] {
  let seenAffiliatePending = false
  return rows.filter((row) => {
    if (!isAffiliatePendingReviewNotification(row)) return true
    if (seenAffiliatePending) return false
    seenAffiliatePending = true
    return true
  })
}

/** Badge & header — satu pending affiliate = satu unread. */
export function countUnreadNotificationsForDisplay(rows: AccountNotification[]): number {
  let affiliatePendingUnread = false
  let count = 0
  for (const row of rows) {
    if (row.is_read) continue
    if (isAffiliatePendingReviewNotification(row)) {
      if (!affiliatePendingUnread) {
        affiliatePendingUnread = true
        count += 1
      }
      continue
    }
    count += 1
  }
  return count
}

export const markAffiliatePendingReviewNotificationsRead = async (userId: string) => {
  const rows = await pb.collection(COLLECTION).getFullList<AccountNotification>({
    filter: `user_id = "${userId}" && is_read = false`,
    sort: "-created",
  })
  const pending = rows.filter(isAffiliatePendingReviewNotification)
  for (const row of pending) {
    if (row.id) await pb.collection(COLLECTION).update(row.id, { is_read: true })
  }
  return pending.length
}

export const markChatReplyNotificationsRead = async (userId: string) => {
  const rows = await pb.collection(COLLECTION).getFullList<AccountNotification>({
    filter: `user_id = "${userId}" && is_read = false && title = "Balasan chat dari admin"`,
    sort: "-created",
  })
  for (const row of rows) {
    await pb.collection(COLLECTION).update(row.id, { is_read: true })
  }
}

