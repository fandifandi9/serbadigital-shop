import { pb } from "@/lib/pocketbase"
import {
  ADMIN_ACTIVITY_CHANGED_EVENT,
  ADMIN_ACTIVITY_COLLECTION,
  type AdminActivity,
  type AdminActivityType,
} from "@/lib/adminActivity"
import { AFFILIATE_COLLECTIONS } from "@/lib/affiliate"

/** Modul admin yang punya badge notifikasi di sidebar. */
export type AdminNotifyModule = "orders" | "affiliate" | "distributor" | "discussions"

const MODULE_HREFS: Record<AdminNotifyModule, string> = {
  orders: "/admin/orders",
  affiliate: "/admin/affiliate",
  distributor: "/admin/distributor",
  discussions: "/admin/discussions",
}

const MODULE_ACTIVITY_TYPES: Record<AdminNotifyModule, AdminActivityType[]> = {
  orders: ["order_created", "payment_proof"],
  affiliate: ["affiliate_application"],
  distributor: ["info"],
  discussions: ["discussion"],
}

const AFFILIATE_PENDING_SEEN_KEY = "admin_affiliate_pending_seen_ids_v1"

export function adminModuleFromPath(pathname: string): AdminNotifyModule | null {
  const path = pathname || ""
  if (path === "/admin/orders" || path.startsWith("/admin/orders/")) return "orders"
  if (path === "/admin/affiliate" || path.startsWith("/admin/affiliate/")) return "affiliate"
  if (path === "/admin/distributor" || path.startsWith("/admin/distributor/")) return "distributor"
  if (path === "/admin/discussions" || path.startsWith("/admin/discussions/")) return "discussions"
  return null
}

export function adminModuleHref(module: AdminNotifyModule): string {
  return MODULE_HREFS[module]
}

function activityBelongsToModule(row: AdminActivity, module: AdminNotifyModule): boolean {
  const type = String(row.type || "") as AdminActivityType
  if (MODULE_ACTIVITY_TYPES[module].includes(type)) {
    if (module === "distributor") {
      const link = String(row.link || "").toLowerCase()
      return link.includes("/admin/distributor") || link.includes("distributor")
    }
    if (module === "discussions" && type === "info") return false
    return true
  }
  if (module === "distributor") {
    const link = String(row.link || "").toLowerCase()
    return link.includes("/admin/distributor")
  }
  return false
}

function readSeenAffiliatePendingIds(): Set<string> {
  if (typeof window === "undefined") return new Set()
  try {
    const raw = window.localStorage.getItem(AFFILIATE_PENDING_SEEN_KEY)
    const arr = raw ? (JSON.parse(raw) as string[]) : []
    return new Set(Array.isArray(arr) ? arr : [])
  } catch {
    return new Set()
  }
}

function writeSeenAffiliatePendingIds(ids: string[]) {
  if (typeof window === "undefined") return
  const prev = readSeenAffiliatePendingIds()
  for (const id of ids) prev.add(id)
  window.localStorage.setItem(AFFILIATE_PENDING_SEEN_KEY, JSON.stringify([...prev]))
}

export function dispatchAdminModuleNotificationsChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(ADMIN_ACTIVITY_CHANGED_EVENT))
  }
}

async function fetchUnreadActivities(): Promise<AdminActivity[]> {
  try {
    return await pb.collection(ADMIN_ACTIVITY_COLLECTION).getFullList<AdminActivity>({
      filter: "is_read = false",
      fields: "id,type,link,is_read",
      sort: "-created",
    })
  } catch {
    return []
  }
}

async function fetchUnseenAffiliatePendingCount(): Promise<number> {
  try {
    const rows = await pb.collection(AFFILIATE_COLLECTIONS.applications).getFullList<{ id: string }>({
      filter: 'status = "pending"',
      fields: "id",
    })
    const seen = readSeenAffiliatePendingIds()
    return (rows || []).filter((r) => r.id && !seen.has(r.id)).length
  } catch {
    return 0
  }
}

export async function countAdminModuleUnread(
  module: AdminNotifyModule,
  activities?: AdminActivity[]
): Promise<number> {
  const rows = activities ?? (await fetchUnreadActivities())
  let count = rows.filter((r) => activityBelongsToModule(r, module)).length
  if (module === "affiliate") {
    count += await fetchUnseenAffiliatePendingCount()
  }
  return count
}

export async function countAllAdminModuleUnread(): Promise<Record<AdminNotifyModule, number>> {
  const rows = await fetchUnreadActivities()
  const [orders, affiliate, distributor, discussions] = await Promise.all([
    countAdminModuleUnread("orders", rows),
    countAdminModuleUnread("affiliate", rows),
    countAdminModuleUnread("distributor", rows),
    countAdminModuleUnread("discussions", rows),
  ])
  return { orders, affiliate, distributor, discussions }
}

export async function markAdminModuleActivitiesRead(module: AdminNotifyModule): Promise<void> {
  const rows = await fetchUnreadActivities()
  const toMark = rows.filter((r) => activityBelongsToModule(r, module))
  for (const row of toMark) {
    if (row.id) {
      await pb.collection(ADMIN_ACTIVITY_COLLECTION).update(row.id, { is_read: true })
    }
  }

  if (module === "affiliate") {
    try {
      const pending = await pb.collection(AFFILIATE_COLLECTIONS.applications).getFullList<{ id: string }>({
        filter: 'status = "pending"',
        fields: "id",
      })
      writeSeenAffiliatePendingIds((pending || []).map((p) => p.id).filter(Boolean))
    } catch {
      /* ignore */
    }
  }
}
