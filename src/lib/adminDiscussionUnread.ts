/**
 * Logika badge unread Diskusi — persist di localStorage (PB belum punya admin_seen di semua env).
 */

import { resolveDiscussionWhatsAppPhone } from "@/lib/whatsappInbox"

export function parseDiscussionTs(iso?: string): number {
  const t = new Date(iso || "").getTime()
  return Number.isFinite(t) ? t : 0
}

export function discussionThreadTimestamp(row: { updated?: string; created?: string }): number {
  return Math.max(parseDiscussionTs(row.updated), parseDiscussionTs(row.created))
}

const ROW_SEEN_KEY = "admin_discussion_seen_map_v1"
const GROUP_SEEN_KEY = "admin_discussion_group_seen_map_v1"
const READ_ROW_IDS_KEY = "admin_discussion_read_row_ids_v1"

export function readAdminDiscussionSeenMap(): Record<string, number> {
  if (typeof window === "undefined") return {}
  try {
    const raw = window.localStorage.getItem(ROW_SEEN_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as Record<string, number>
    return parsed && typeof parsed === "object" ? parsed : {}
  } catch {
    return {}
  }
}

export function writeAdminDiscussionSeenMap(map: Record<string, number>): void {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(ROW_SEEN_KEY, JSON.stringify(map))
  } catch {
    /* ignore */
  }
}

export function readAdminDiscussionGroupSeenMap(): Record<string, number> {
  if (typeof window === "undefined") return {}
  try {
    const raw = window.localStorage.getItem(GROUP_SEEN_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as Record<string, number>
    return parsed && typeof parsed === "object" ? parsed : {}
  } catch {
    return {}
  }
}

export function writeAdminDiscussionGroupSeenMap(map: Record<string, number>): void {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(GROUP_SEEN_KEY, JSON.stringify(map))
  } catch {
    /* ignore */
  }
}

export function readDiscussionReadRowIds(): Set<string> {
  if (typeof window === "undefined") return new Set()
  try {
    const raw = window.localStorage.getItem(READ_ROW_IDS_KEY)
    if (!raw) return new Set()
    const parsed = JSON.parse(raw) as string[]
    return new Set(Array.isArray(parsed) ? parsed.filter(Boolean) : [])
  } catch {
    return new Set()
  }
}

export function writeDiscussionReadRowIds(ids: Iterable<string>): void {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(READ_ROW_IDS_KEY, JSON.stringify([...new Set(ids)]))
  } catch {
    /* ignore */
  }
}

/** Kunci percakapan (satu kontak = satu grup), sama dengan grouping di halaman Diskusi. */
export function discussionGroupKey(row: {
  id?: string
  user_id?: string
  user_name?: string
  guest_contact_method?: string
  guest_contact_value?: string
}): string {
  const uid = String(row.user_id || "").trim()
  if (uid) return `user:${uid}`
  const phone = resolveDiscussionWhatsAppPhone(row)
  if (phone) return `guest:wa:${phone}`
  const name = String(row.user_name || "").trim().toLowerCase()
  if (name) return `guest:name:${name}`
  return `guest:thread:${row.id || "unknown"}`
}

export function markDiscussionRowsSeenLocally(
  rowIds: string[],
  rows: DiscussionUnreadFields[],
  seenAt = Date.now(),
): Record<string, number> {
  const prev = readAdminDiscussionSeenMap()
  const next = { ...prev }
  for (const id of rowIds) {
    const row = rows.find((r) => r.id === id)
    const ts = row ? discussionThreadTimestamp(row) : seenAt
    next[id] = Math.max(Number(prev[id] || 0), ts, seenAt)
  }
  writeAdminDiscussionSeenMap(next)

  const readIds = readDiscussionReadRowIds()
  for (const id of rowIds) readIds.add(id)
  writeDiscussionReadRowIds(readIds)

  return next
}

export function markDiscussionGroupSeenLocally(groupKey: string, seenAt = Date.now()): Record<string, number> {
  const prev = readAdminDiscussionGroupSeenMap()
  const next = { ...prev, [groupKey]: Math.max(Number(prev[groupKey] || 0), seenAt) }
  writeAdminDiscussionGroupSeenMap(next)
  return next
}

export type DiscussionUnreadFields = {
  id: string
  updated?: string
  created?: string
  admin_seen?: boolean
  admin_reply?: string
  status?: string
  user_id?: string
  user_name?: string
  guest_contact_method?: string
  guest_contact_value?: string
}

export function isDiscussionUnreadForAdmin(
  row: DiscussionUnreadFields,
  seenMap?: Record<string, number>,
  groupSeenMap?: Record<string, number>,
  readRowIds?: Set<string>,
): boolean {
  const readIds = readRowIds ?? readDiscussionReadRowIds()
  if (readIds.has(row.id)) return false
  if (row.admin_seen === true) return false
  if (String(row.status || "").toLowerCase() === "replied") return false

  const rowUpdated = discussionThreadTimestamp(row)
  const gsm = groupSeenMap ?? readAdminDiscussionGroupSeenMap()
  const groupSeen = Number(gsm[discussionGroupKey(row)] || 0)
  if (groupSeen > 0 && (rowUpdated <= 0 || groupSeen >= rowUpdated)) return false

  const sm = seenMap ?? readAdminDiscussionSeenMap()
  const seenAt = Number(sm[row.id] || 0)
  if (seenAt > 0 && (rowUpdated <= 0 || seenAt >= rowUpdated)) return false

  return true
}

export function countAdminDiscussionUnread(rows: DiscussionUnreadFields[]): number {
  const seenMap = readAdminDiscussionSeenMap()
  const groupSeenMap = readAdminDiscussionGroupSeenMap()
  const readRowIds = readDiscussionReadRowIds()
  return rows.filter((r) => isDiscussionUnreadForAdmin(r, seenMap, groupSeenMap, readRowIds)).length
}

export const ADMIN_DISCUSSIONS_SEEN_EVENT = "admin-discussions-seen-changed"
