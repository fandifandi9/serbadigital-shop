import type PocketBase from "pocketbase"
import { escapePbString } from "@/lib/categories"
import { cartLineStockKey } from "@/lib/cartStock"
import { pocketbaseCollectionExists } from "@/lib/pocketbaseAdminHttp"

/** Koleksi PocketBase — buat manual (lihat STOCK_RESERVATIONS.md). */
export const STOCK_RESERVATIONS_COLLECTION = "stock_reservations"

export const STOCK_RESERVATION_HOURS = 24

export type StockReservationLine = {
  product_id: string
  variant_id?: string
  quantity: number
  name?: string
}

export type StockReservationRecord = {
  id: string
  order_id?: string
  product_id?: string
  variant_id?: string
  quantity?: number
  expires_at?: string
  status?: "active" | "released" | "consumed" | string
}

function pbNowIso(): string {
  return new Date().toISOString()
}

function reservationExpiresAt(): string {
  return new Date(Date.now() + STOCK_RESERVATION_HOURS * 60 * 60 * 1000).toISOString()
}

function variantFilterValue(variant_id?: string): string {
  const v = String(variant_id || "").trim()
  return v ? escapePbString(v) : ""
}

export async function reservationsCollectionReady(pb: PocketBase): Promise<boolean> {
  return pocketbaseCollectionExists(pb, STOCK_RESERVATIONS_COLLECTION)
}

export async function getPhysicalStock(
  pb: PocketBase,
  product_id: string,
  variant_id?: string,
): Promise<number> {
  const pid = String(product_id || "").trim()
  if (!pid) return 0

  if (variant_id?.trim()) {
    try {
      const v = await pb.collection("product_variants").getOne<{
        stock?: number
        is_active?: boolean
        product_id?: string
      }>(variant_id.trim(), { fields: "id,product_id,stock,is_active" })
      if (v.is_active === false) return 0
      if (String(v.product_id || "").trim() !== pid) return 0
      return Math.max(0, Number(v.stock) || 0)
    } catch {
      return 0
    }
  }

  try {
    const p = await pb.collection("products").getOne<{ stock?: number; is_active?: boolean }>(pid, {
      fields: "id,stock,is_active",
    })
    if (p.is_active === false) return 0
    return Math.max(0, Number(p.stock) || 0)
  } catch {
    return 0
  }
}

/** Jumlah yang sedang direservasi (status active & belum kedaluwarsa). */
export async function getReservedQuantity(
  pb: PocketBase,
  product_id: string,
  variant_id?: string,
  excludeOrderId?: string,
): Promise<number> {
  if (!(await reservationsCollectionReady(pb))) return 0

  const pid = escapePbString(product_id)
  const vid = variantFilterValue(variant_id)
  const now = pbNowIso()

  let filter = `status = "active" && expires_at > "${now}" && product_id = "${pid}"`
  if (vid) {
    filter += ` && variant_id = "${vid}"`
  } else {
    filter += ` && (variant_id = "" || variant_id = null)`
  }
  if (excludeOrderId?.trim()) {
    filter += ` && order_id != "${escapePbString(excludeOrderId.trim())}"`
  }

  try {
    const rows = await pb.collection(STOCK_RESERVATIONS_COLLECTION).getFullList<StockReservationRecord>({
      filter,
      fields: "id,quantity",
    })
    return (rows || []).reduce((acc, row) => acc + Math.max(0, Number(row.quantity) || 0), 0)
  } catch (err) {
    console.warn("getReservedQuantity:", err)
    return 0
  }
}

export async function getAvailableQuantity(
  pb: PocketBase,
  product_id: string,
  variant_id?: string,
  excludeOrderId?: string,
): Promise<number> {
  const physical = await getPhysicalStock(pb, product_id, variant_id)
  const reserved = await getReservedQuantity(pb, product_id, variant_id, excludeOrderId)
  return Math.max(0, physical - reserved)
}

export async function fetchAvailableLimitsForLines(
  pb: PocketBase,
  lines: StockReservationLine[],
  excludeOrderId?: string,
): Promise<Record<string, number>> {
  const limits: Record<string, number> = {}
  const seen = new Set<string>()

  for (const line of lines) {
    const key = cartLineStockKey(line.product_id, line.variant_id)
    if (seen.has(key)) continue
    seen.add(key)
    limits[key] = await getAvailableQuantity(pb, line.product_id, line.variant_id, excludeOrderId)
  }

  return limits
}

export async function createStockReservations(
  pb: PocketBase,
  orderId: string,
  lines: StockReservationLine[],
): Promise<{ expiresAt: string }> {
  if (!(await reservationsCollectionReady(pb))) {
    throw new Error(
      "Koleksi stock_reservations belum ada di PocketBase. Lihat STOCK_RESERVATIONS.md di project.",
    )
  }

  const expiresAt = reservationExpiresAt()
  const merged = new Map<string, StockReservationLine>()

  for (const line of lines) {
    const product_id = String(line.product_id || "").trim()
    if (!product_id) continue
    const variant_id = line.variant_id ? String(line.variant_id).trim() : ""
    const key = cartLineStockKey(product_id, variant_id || undefined)
    const qty = Math.max(1, Number(line.quantity) || 1)
    const prev = merged.get(key)
    if (prev) {
      prev.quantity += qty
      continue
    }
    merged.set(key, {
      product_id,
      variant_id: variant_id || undefined,
      quantity: qty,
      name: line.name,
    })
  }

  for (const entry of merged.values()) {
    const available = await getAvailableQuantity(pb, entry.product_id, entry.variant_id, orderId)
    if (available < entry.quantity) {
      const label = entry.name || entry.product_id
      throw new Error(`Stok tidak mencukupi untuk "${label}" (tersedia ${available}, diminta ${entry.quantity}).`)
    }
  }

  const createdIds: string[] = []
  try {
    for (const entry of merged.values()) {
      const row = await pb.collection(STOCK_RESERVATIONS_COLLECTION).create<{ id: string }>({
        order_id: orderId,
        product_id: entry.product_id,
        variant_id: entry.variant_id || "",
        quantity: entry.quantity,
        expires_at: expiresAt,
        status: "active",
      })
      createdIds.push(row.id)
    }
  } catch (err) {
    for (const id of createdIds) {
      try {
        await pb.collection(STOCK_RESERVATIONS_COLLECTION).update(id, { status: "released" })
      } catch {
        /* ignore */
      }
    }
    throw err
  }

  try {
    await pb.collection("orders").update(orderId, {
      reservation_expires_at: expiresAt,
    } as Record<string, unknown>)
  } catch {
    /* field opsional di PB */
  }

  return { expiresAt }
}

export async function releaseStockReservationsForOrder(
  pb: PocketBase,
  orderId: string,
  nextStatus: "released" | "consumed" = "released",
): Promise<number> {
  if (!(await reservationsCollectionReady(pb))) return 0

  const oid = escapePbString(orderId)
  try {
    const rows = await pb.collection(STOCK_RESERVATIONS_COLLECTION).getFullList<StockReservationRecord>({
      filter: `order_id = "${oid}" && status = "active"`,
    })
    for (const row of rows || []) {
      await pb.collection(STOCK_RESERVATIONS_COLLECTION).update(row.id, { status: nextStatus })
    }
    return rows?.length || 0
  } catch (err) {
    console.warn("releaseStockReservationsForOrder:", err)
    return 0
  }
}

/** Lepas reservasi yang sudah lewat 24 jam (cron). */
export async function releaseExpiredStockReservations(pb: PocketBase): Promise<{ released: number }> {
  if (!(await reservationsCollectionReady(pb))) return { released: 0 }

  const now = pbNowIso()
  try {
    const rows = await pb.collection(STOCK_RESERVATIONS_COLLECTION).getFullList<StockReservationRecord>({
      filter: `status = "active" && expires_at <= "${now}"`,
    })
    for (const row of rows || []) {
      await pb.collection(STOCK_RESERVATIONS_COLLECTION).update(row.id, { status: "released" })
    }
    return { released: rows?.length || 0 }
  } catch (err) {
    console.warn("releaseExpiredStockReservations:", err)
    return { released: 0 }
  }
}
