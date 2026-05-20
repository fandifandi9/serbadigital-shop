import { resolveOrderPayableAmount } from "@/lib/orderFinancials"

export type AdminCustomerUser = {
  id: string
  name?: string
  email?: string
  phone?: string
  role?: string
  created: string
}

export type AdminCustomerOrderRow = {
  id: string
  user_id?: string
  order_number?: string
  name?: string
  email?: string
  phone?: string
  total?: number
  grand_total?: number
  status?: string
  payment_status?: string
  created: string
}

export type UserAddressHint = {
  user_id?: string
  recipient_name?: string
  phone?: string
  email?: string
  city?: string
  is_default?: boolean
}

/** Kontak terbaik dari pesanan / alamat (pesanan terbaru menang). */
export type CustomerContactHint = {
  name?: string
  email?: string
  phone?: string
  city?: string
}

function pickText(...values: (string | undefined)[]): string {
  for (const v of values) {
    const t = String(v || "").trim()
    if (t) return t
  }
  return ""
}

export function buildContactHintsFromOrders(orders: AdminCustomerOrderRow[]): Map<string, CustomerContactHint> {
  const map = new Map<string, CustomerContactHint>()
  const sorted = [...orders].sort(
    (a, b) => new Date(b.created).getTime() - new Date(a.created).getTime(),
  )

  for (const order of sorted) {
    const uid = String(order.user_id || "").trim()
    if (!uid || map.has(uid)) continue
    map.set(uid, {
      name: pickText(order.name),
      email: pickText(order.email),
      phone: pickText(order.phone),
    })
  }

  return map
}

export function buildContactHintsFromAddresses(addresses: UserAddressHint[]): Map<string, CustomerContactHint> {
  const map = new Map<string, CustomerContactHint>()
  const byUser = new Map<string, UserAddressHint[]>()

  for (const row of addresses) {
    const uid = String(row.user_id || "").trim()
    if (!uid) continue
    if (!byUser.has(uid)) byUser.set(uid, [])
    byUser.get(uid)!.push(row)
  }

  for (const [uid, rows] of byUser) {
    const sorted = [...rows].sort((a, b) => {
      if (a.is_default && !b.is_default) return -1
      if (!a.is_default && b.is_default) return 1
      return 0
    })
    const a = sorted[0]
    if (!a) continue
    map.set(uid, {
      name: pickText(a.recipient_name),
      email: pickText(a.email),
      phone: pickText(a.phone),
      city: pickText(a.city),
    })
  }

  return map
}

/** Gabungkan profil PB + hint pesanan + hint alamat. */
export function enrichCustomerUser(
  user: AdminCustomerUser,
  orderHint?: CustomerContactHint,
  addressHint?: CustomerContactHint,
): AdminCustomerUser {
  return {
    ...user,
    name: pickText(user.name, orderHint?.name, addressHint?.name),
    email: pickText(user.email, orderHint?.email, addressHint?.email),
    phone: pickText(user.phone, orderHint?.phone, addressHint?.phone),
  }
}

export function enrichCustomerList(
  users: AdminCustomerUser[],
  orders: AdminCustomerOrderRow[],
  addresses: UserAddressHint[] = [],
): AdminCustomerUser[] {
  const fromOrders = buildContactHintsFromOrders(orders)
  const fromAddresses = buildContactHintsFromAddresses(addresses)
  return users.map((u) =>
    enrichCustomerUser(u, fromOrders.get(u.id), fromAddresses.get(u.id)),
  )
}

export type CustomerOrderStats = {
  orderCount: number
  paidOrderCount: number
  totalSpent: number
  lastOrderAt?: string
}

export type CustomerWithStats = AdminCustomerUser & CustomerOrderStats

const PAID_PAYMENT = new Set(["paid"])

export function isPaidOrder(order: AdminCustomerOrderRow): boolean {
  if (String(order.status || "").toLowerCase() === "cancelled") return false
  return PAID_PAYMENT.has(String(order.payment_status || "").toLowerCase())
}

export function buildCustomerStatsMap(
  orders: AdminCustomerOrderRow[],
): Map<string, CustomerOrderStats> {
  const map = new Map<string, CustomerOrderStats>()

  for (const order of orders) {
    const uid = String(order.user_id || "").trim()
    if (!uid) continue

    const prev = map.get(uid) || {
      orderCount: 0,
      paidOrderCount: 0,
      totalSpent: 0,
    }

    prev.orderCount += 1
    const created = order.created
    if (!prev.lastOrderAt || new Date(created).getTime() > new Date(prev.lastOrderAt).getTime()) {
      prev.lastOrderAt = created
    }

    if (isPaidOrder(order)) {
      prev.paidOrderCount += 1
      prev.totalSpent += resolveOrderPayableAmount(order)
    }

    map.set(uid, prev)
  }

  return map
}

export function mergeCustomersWithStats(
  users: AdminCustomerUser[],
  statsMap: Map<string, CustomerOrderStats>,
): CustomerWithStats[] {
  return users.map((u) => {
    const s = statsMap.get(u.id)
    return {
      ...u,
      orderCount: s?.orderCount ?? 0,
      paidOrderCount: s?.paidOrderCount ?? 0,
      totalSpent: s?.totalSpent ?? 0,
      lastOrderAt: s?.lastOrderAt,
    }
  })
}

export function buildRecentOrdersByUser(
  orders: AdminCustomerOrderRow[],
  limitPerUser = 8,
): Record<string, AdminCustomerOrderRow[]> {
  const byUser: Record<string, AdminCustomerOrderRow[]> = {}
  for (const o of orders) {
    const uid = String(o.user_id || "").trim()
    if (!uid) continue
    if (!byUser[uid]) byUser[uid] = []
    if (byUser[uid].length < limitPerUser) byUser[uid].push(o)
  }
  return byUser
}

export function roleLabelId(role?: string): string {
  const r = String(role || "").toLowerCase()
  if (r === "affiliate") return "Affiliate"
  if (r === "reseller") return "Reseller"
  if (r === "customer") return "Pelanggan"
  if (r === "admin") return "Admin"
  return r ? r.charAt(0).toUpperCase() + r.slice(1) : "—"
}

export function formatShortDate(iso?: string): string {
  if (!iso) return "—"
  try {
    return new Date(iso).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    })
  } catch {
    return "—"
  }
}
