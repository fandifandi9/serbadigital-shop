/** Tipe data label thermal (React print) — mapping dari koleksi `orders` + pengaturan toko. */

export type ThermalLabelPrintData = {
  trackingNumber: string
  invoiceNumber: string
  recipientName: string
  recipientPhone: string
  recipientStreet: string
  recipientLocationLine: string
  recipientNote: string
  sellerName: string
  sellerPhone: string
  courierName: string
  courierService: string
  footerImageUrl?: string
}

/** @deprecated Gunakan ThermalLabelPrintData + halaman /print/shipping-label */
export type ShippingLabelPayload = ThermalLabelPrintData & {
  receiverName: string
  receiverPhone: string
  receiverAddress: string
  receiverCity: string
  shippingServiceLabel: string
  buyerNote: string
  expeditionLogoUrl?: string
  expeditionName?: string
  storeFooterImageUrl?: string
}

import { labelForCanonicalShippingService, normalizeShippingServiceForLookup } from "@/lib/shippingServices"

export function formatShippingServiceLabel(service?: string): string {
  const raw = String(service || "").trim().toLowerCase()
  if (!raw) return "-"
  const canon = normalizeShippingServiceForLookup(raw)
  const known = labelForCanonicalShippingService(canon)
  if (known) return known
  const legacy: Record<string, string> = {
    instant: "Instan",
    instan: "Instan",
    regular: "Reguler",
    economy: "Ekonomi",
  }
  if (legacy[canon]) return legacy[canon]
  return canon.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase())
}

/** Nomor pelacakan untuk barcode/QR: tanpa spasi, karakter aman CODE128. */
export function normalizeTrackingForBarcode(raw: string): string {
  const t = String(raw || "").trim()
  if (!t || t === "-") return ""
  const compact = t.replace(/\s+/g, "").toUpperCase()
  const safe = compact.replace(/[^A-Z0-9\-_.]/g, "")
  return safe || compact
}

/** Buka tab cetak label (React + layout fixed mm). */
export function openShippingLabelPrintByOrderId(orderId: string): boolean {
  const id = String(orderId || "").trim()
  if (!id) return false
  const origin = typeof window !== "undefined" ? window.location.origin : ""
  const url = `${origin}/print/shipping-label?order=${encodeURIComponent(id)}`
  const win = window.open(url, "_blank", "noopener,noreferrer")
  return Boolean(win)
}
