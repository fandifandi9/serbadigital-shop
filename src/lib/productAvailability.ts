import { normalizeListingStatus } from "@/lib/productSpecs"

/**
 * Ketersediaan tampilan untuk pembeli (tanpa angka stok).
 * Angka internal tetap dipakai di PocketBase / checkout untuk batas qty & validasi.
 */

/** Stok 1..N (inklusif) ditampilkan sebagai "menipis"; 0 = habis; di atas N = tersedia. */
export const LOW_STOCK_MAX_UNITS = 5

export type ProductAvailability = "in_stock" | "low_stock" | "out_of_stock" | "preorder"

export function availabilityFromUnits(units: number): ProductAvailability {
  const n = Math.max(0, Math.floor(Number(units) || 0))
  if (n <= 0) return "out_of_stock"
  if (n <= LOW_STOCK_MAX_UNITS) return "low_stock"
  return "in_stock"
}

/** Status tampilan pembeli: preorder mengalahkan stok (bukan lagi “Tersedia” hanya karena angka stok). */
export function buyerAvailabilityFromListing(params: {
  listingPreorder: boolean
  units: number
}): ProductAvailability {
  if (params.listingPreorder) return "preorder"
  return availabilityFromUnits(params.units)
}

/** Admin daftar produk: PO dari `listing_status`, bukan dari angka stok saja. */
export function adminProductAvailability(listingStatus: unknown, units: number): ProductAvailability {
  if (normalizeListingStatus(listingStatus) === "preorder") return "preorder"
  return availabilityFromUnits(units)
}

export function isListingPreorder(listingStatus: unknown): boolean {
  return normalizeListingStatus(listingStatus) === "preorder"
}

export function availabilityLabel(av: ProductAvailability, lang: "EN" | "ID"): string {
  if (lang === "EN") {
    if (av === "preorder") return "Preorder"
    if (av === "out_of_stock") return "Out of stock"
    if (av === "low_stock") return "Low stock"
    return "Ready"
  }
  if (av === "preorder") return "PO"
  if (av === "out_of_stock") return "Habis"
  if (av === "low_stock") return "Menipis"
  return "Tersedia"
}

/** Warna teks untuk status ketersediaan (teks saja, bukan badge). */
export function availabilityToneClass(av: ProductAvailability): string {
  if (av === "preorder") return "text-amber-800"
  if (av === "out_of_stock") return "text-rose-600"
  if (av === "low_stock") return "text-amber-700"
  return "text-emerald-600"
}

/** Kelas badge/pill ringkas (admin / kartu). */
export function availabilityBadgeClass(av: ProductAvailability): string {
  if (av === "preorder") return "bg-amber-50 text-amber-900 ring-amber-100"
  if (av === "out_of_stock") return "bg-rose-50 text-rose-700 ring-rose-100"
  if (av === "low_stock") return "bg-amber-50 text-amber-800 ring-amber-100"
  return "bg-emerald-50 text-emerald-800 ring-emerald-100"
}

/** Pesan checkout: tanpa menyebut jumlah unit ke pembeli. */
export function checkoutInsufficientStockMessage(params: {
  name: string
  variant: boolean
  lang: "EN" | "ID"
}): string {
  const { name, variant, lang } = params
  if (lang === "EN") {
    return variant
      ? `Not enough stock for variant “${name}”. Reduce the quantity or pick another variant.`
      : `Not enough stock for “${name}”. Reduce the quantity or remove the item.`
  }
  return variant
    ? `Stok varian “${name}” tidak mencukupi. Kurangi jumlah atau pilih varian lain.`
    : `Stok “${name}” tidak mencukupi. Kurangi jumlah atau hapus item dari keranjang.`
}
