/**
 * Layanan kirim standar toko (tarif per kg per kota: koleksi `shipping_rates`).
 * Di PocketBase, field `service` (Select) harus berisi persis salah satu nilai di bawah;
 * tambahkan `next_day` jika sebelumnya hanya same_day | reguler | ekonomi.
 */
export const SHIPPING_SERVICE_OPTIONS = [
  { value: "same_day", label: "Same day" },
  { value: "next_day", label: "Next day" },
  { value: "reguler", label: "Reguler" },
  { value: "ekonomi", label: "Ekonomi" },
] as const

export type CanonicalShippingService = (typeof SHIPPING_SERVICE_OPTIONS)[number]["value"]

export const SHIPPING_SERVICE_VALUES: CanonicalShippingService[] = SHIPPING_SERVICE_OPTIONS.map(
  (o) => o.value
) as CanonicalShippingService[]

export function labelForCanonicalShippingService(service: string): string | undefined {
  const raw = String(service || "").trim().toLowerCase()
  const canon = normalizeShippingServiceForLookup(raw)
  const row = SHIPPING_SERVICE_OPTIONS.find((o) => o.value === canon)
  return row?.label
}

/** Samakan typo / sinonim ke nilai kanonik untuk lookup tarif & label. */
export function normalizeShippingServiceForLookup(raw: string): string {
  const s = String(raw || "").trim().toLowerCase()
  if (s === "economy" || s === "economi") return "ekonomi"
  if (s === "regular") return "reguler"
  if (s === "same day" || s === "sameday") return "same_day"
  if (s === "next day" || s === "nextday") return "next_day"
  return s
}
