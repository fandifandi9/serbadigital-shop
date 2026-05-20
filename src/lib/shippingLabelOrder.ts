import { normalizeAddressText } from "@/lib/addressText"
import { resolveBuyerNoteForLabel } from "@/lib/orderBuyerNote"
import {
  formatOrderShippingLocation,
  splitOrderStreetAndLocation,
} from "@/lib/userAddressForm"
import type { Expedition } from "@/lib/expeditions"
import {
  formatShippingServiceLabel,
  openShippingLabelPrintByOrderId,
  type ThermalLabelPrintData,
} from "@/lib/shippingLabel"
import { pb } from "@/lib/pocketbase"

type OrderLike = {
  id: string
  user_id?: string
  order_number?: string
  name?: string
  phone?: string
  address?: string
  city?: string
  province?: string
  postal_code?: string
  service?: string
  tracking_number?: string
  buyer_note?: string
  note?: string
  expand?: { expedition?: Expedition & { logo?: string } }
  expedition?: string
}

type SettingsLike = {
  id?: string
  store_name?: string
  store_phone?: string
  shipping_label_footer?: string
}

type StoreLike = {
  id: string
  shipping_label_footer?: string
}

export function formatOrderInvoiceNumber(order: OrderLike): string {
  return order.order_number?.trim() || order.id
}

/** Susun field label dari record `orders` + pengaturan toko (footer: `settings` atau opsional `stores`). */
export function buildThermalLabelPrintDataFromOrder(
  order: OrderLike,
  settings: SettingsLike | null | undefined
): ThermalLabelPrintData {
  const expedition = order.expand?.expedition
  const trackingNumber = String(order.tracking_number || "").trim() || "-"
  const locationLine = formatOrderShippingLocation(order)
  const { street } = splitOrderStreetAndLocation(order.address, locationLine)
  const streetLine = street || normalizeAddressText(String(order.address || "")) || "—"
  const loc =
    locationLine && locationLine !== "-" && locationLine !== streetLine ? locationLine : ""

  const courierName = expedition?.name?.trim() || "—"
  const courierService = formatShippingServiceLabel(order.service)

  return {
    trackingNumber,
    invoiceNumber: formatOrderInvoiceNumber(order),
    recipientName: String(order.name || "-").trim(),
    recipientPhone: String(order.phone || "").trim(),
    recipientStreet: streetLine,
    recipientLocationLine: loc,
    recipientNote: String(order.buyer_note || order.note || "").trim(),
    sellerName: String(settings?.store_name || "Serbadigital").trim() || "Serbadigital",
    sellerPhone: String(settings?.store_phone || "-").trim() || "-",
    courierName,
    courierService,
  }
}

async function resolveFooterImageUrl(): Promise<string | undefined> {
  try {
    const stores = await pb.collection("stores").getFullList<StoreLike>({ sort: "-updated", perPage: 1 })
    const row = stores?.[0]
    if (row?.id && row.shipping_label_footer) {
      return pb.files.getURL(row as Parameters<typeof pb.files.getURL>[0], row.shipping_label_footer)
    }
  } catch {
    /* koleksi stores / rules tidak ada */
  }
  try {
    const rows = await pb.collection("settings").getFullList<SettingsLike>({ sort: "-updated", perPage: 1 })
    const settings = rows?.[0] ?? null
    if (settings?.id && settings.shipping_label_footer) {
      return pb.files.getURL(
        settings as Parameters<typeof pb.files.getURL>[0],
        settings.shipping_label_footer
      )
    }
  } catch {
    /* ignore */
  }
  return undefined
}

/** Ambil data label untuk halaman cetak (klien, dengan sesi PocketBase). */
export async function fetchThermalLabelPrintData(orderId: string): Promise<ThermalLabelPrintData | null> {
  const id = String(orderId || "").trim()
  if (!id) return null

  let full: OrderLike
  try {
    full = await pb.collection("orders").getOne<OrderLike>(id, { expand: "expedition" })
  } catch {
    return null
  }

  const tracking = String(full.tracking_number || "").trim()
  if (!tracking) return null

  let settings: SettingsLike | null = null
  try {
    const rows = await pb.collection("settings").getFullList<SettingsLike>({ sort: "-updated", perPage: 1 })
    settings = rows?.[0] ?? null
  } catch {
    settings = null
  }

  const footerImageUrl = await resolveFooterImageUrl()
  const buyerNote = await resolveBuyerNoteForLabel(full)

  const base = buildThermalLabelPrintDataFromOrder(full, settings)
  return {
    ...base,
    recipientNote: String(buyerNote || "").trim() || base.recipientNote,
    footerImageUrl,
  }
}

export async function printShippingLabelForOrder(order: OrderLike): Promise<boolean> {
  const tracking = String(order.tracking_number || "").trim()
  if (!tracking) {
    alert("Isi nomor resi / nomor paket dulu sebelum cetak label.")
    return false
  }
  const ok = openShippingLabelPrintByOrderId(order.id)
  if (!ok) {
    alert("Popup diblokir browser. Izinkan popup untuk cetak label.")
  }
  return ok
}
