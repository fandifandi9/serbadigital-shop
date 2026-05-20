import {
  SHIPPING_SERVICE_OPTIONS,
  normalizeShippingServiceForLookup,
  type CanonicalShippingService,
} from "@/lib/shippingServices"

/** Kunci kota untuk lookup tarif (huruf kecil, spasi rapat, tanpa aksen). */
export function normalizeShippingCityKey(value: string): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
}

function isJakartaProvinceKey(provinceKey: string): boolean {
  if (!provinceKey) return false
  if (provinceKey === "dki" || provinceKey.includes("dki jakarta")) return true
  if (provinceKey === "jakarta" || provinceKey.startsWith("jakarta ")) return true
  return false
}

function isJakartaCityKey(cityKey: string): boolean {
  if (!cityKey) return false
  if (cityKey === "jakarta" || cityKey === "dki jakarta" || cityKey === "kota jakarta") return true
  if (cityKey.startsWith("jakarta ")) return true
  return false
}

/** Kota induk untuk tarif — mis. Jakarta Utara + DKI Jakarta → `jakarta`. */
export function canonicalShippingCityKey(city: string, province?: string): string {
  const cityKey = normalizeShippingCityKey(city)
  const provinceKey = normalizeShippingCityKey(province || "")

  if (isJakartaProvinceKey(provinceKey) || isJakartaCityKey(cityKey)) {
    return "jakarta"
  }

  return cityKey
}

/** Urutan kunci untuk lookup: exact dulu, lalu kota induk. */
export function shippingCityLookupKeys(city: string, province?: string): string[] {
  const exact = normalizeShippingCityKey(city)
  const canon = canonicalShippingCityKey(city, province)
  const keys: string[] = []
  if (exact) keys.push(exact)
  if (canon && canon !== exact) keys.push(canon)
  return [...new Set(keys)]
}

/** Label kota yang disimpan di PocketBase (konsisten untuk admin). */
export function shippingCityStorageLabel(city: string, province?: string): string {
  const trimmed = String(city || "").trim()
  const key = canonicalShippingCityKey(trimmed, province)
  if (key === "jakarta") return "Jakarta"
  return trimmed || key
}

export type ShippingRateLike = {
  city?: string
  service?: string
  price_per_kg?: number
}

/** Cari tarif per kg untuk kota + layanan (exact, alias Jakarta, lalu kanonik baris tarif). */
export function findShippingRateForAddress<T extends ShippingRateLike>(
  rates: T[],
  city: string,
  province: string | undefined,
  service: string
): T | undefined {
  const svc = normalizeShippingServiceForLookup(service)
  const keys = shippingCityLookupKeys(city, province)

  for (const key of keys) {
    const rate = rates.find(
      (r) =>
        normalizeShippingCityKey(String(r.city || "")) === key &&
        normalizeShippingServiceForLookup(String(r.service || "")) === svc
    )
    if (rate) return rate
  }

  const userCanon = canonicalShippingCityKey(city, province)
  if (!userCanon) return undefined

  return rates.find(
    (r) =>
      canonicalShippingCityKey(String(r.city || "")) === userCanon &&
      normalizeShippingServiceForLookup(String(r.service || "")) === svc
  )
}

export type AvailableShippingServiceOption = {
  value: CanonicalShippingService
  label: string
  pricePerKg: number
}

/** Layanan yang punya tarif per kg > 0 untuk kota alamat (urutan sama seperti pilihan checkout). */
export function listAvailableShippingServicesForAddress<T extends ShippingRateLike>(
  rates: T[],
  city: string,
  province?: string
): AvailableShippingServiceOption[] {
  const trimmedCity = String(city || "").trim()
  if (!trimmedCity || !Array.isArray(rates) || rates.length === 0) return []

  const out: AvailableShippingServiceOption[] = []

  for (const opt of SHIPPING_SERVICE_OPTIONS) {
    const rate = findShippingRateForAddress(rates, trimmedCity, province, opt.value)
    const pricePerKg = rate ? Number(rate.price_per_kg) || 0 : 0
    if (!rate || pricePerKg <= 0) continue
    out.push({ value: opt.value, label: opt.label, pricePerKg })
  }

  return out
}

export function isShippingServiceAvailableForAddress<T extends ShippingRateLike>(
  rates: T[],
  city: string,
  province: string | undefined,
  service: string
): boolean {
  const rate = findShippingRateForAddress(rates, city, province, service)
  return Boolean(rate && (Number(rate.price_per_kg) || 0) > 0)
}
