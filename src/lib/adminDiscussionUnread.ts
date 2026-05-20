/**
 * Logika sama antara Admin Layout (badge menu) dan halaman Diskusi:
 * unread jika belum "dibaca" admin — gabungan admin_seen di PocketBase + map seen di localStorage.
 */

export function parseDiscussionTs(iso?: string): number {
  const t = new Date(iso || "").getTime()
  return Number.isFinite(t) ? t : 0
}

export function discussionThreadTimestamp(row: { updated?: string; created?: string }): number {
  return Math.max(parseDiscussionTs(row.updated), parseDiscussionTs(row.created))
}

export function readAdminDiscussionSeenMap(): Record<string, number> {
  if (typeof window === "undefined") return {}
  try {
    const raw = window.localStorage.getItem("admin_discussion_seen_map_v1")
    if (!raw) return {}
    const parsed = JSON.parse(raw) as Record<string, number>
    return parsed && typeof parsed === "object" ? parsed : {}
  } catch {
    return {}
  }
}

export type DiscussionUnreadFields = {
  id: string
  updated?: string
  created?: string
  admin_seen?: boolean
  admin_reply?: string
  status?: string
}

/** Satu baris diskusi dianggap belum dibaca admin jika belum memenuhi salah satu kriteria "sudah dibaca". */
export function isDiscussionUnreadForAdmin(row: DiscussionUnreadFields, seenMap: Record<string, number>): boolean {
  const seenAt = Number(seenMap[row.id] || 0)
  const rowUpdated = discussionThreadTimestamp(row)
  if (seenAt >= rowUpdated && rowUpdated > 0) return false
  if (String(row.status || "").toLowerCase() === "replied") return false
  if (row.admin_seen === true) return false
  if (row.admin_seen === false) return true
  return !String(row.admin_reply || "").trim()
}

export function countAdminDiscussionUnread(rows: DiscussionUnreadFields[]): number {
  const seenMap = readAdminDiscussionSeenMap()
  return rows.filter((r) => isDiscussionUnreadForAdmin(r, seenMap)).length
}

/** Layout menyegarkan badge setelah halaman Diskusi menandai dibaca. */
export const ADMIN_DISCUSSIONS_SEEN_EVENT = "admin-discussions-seen-changed"
