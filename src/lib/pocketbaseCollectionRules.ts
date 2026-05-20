/**
 * Aturan PocketBase yang disarankan (tempel di Collection → API Rules).
 * Tanpa ini, customer bisa melihat pesanan user lain.
 */
export const POCKETBASE_ORDERS_LIST_RULE =
  '@request.auth.id != "" && (@request.auth.role = "admin" || user_id = @request.auth.id)'

export const POCKETBASE_ORDERS_VIEW_RULE =
  '@request.auth.id != "" && (@request.auth.role = "admin" || user_id = @request.auth.id)'

export const POCKETBASE_ORDERS_CREATE_RULE = '@request.auth.id != "" && user_id = @request.auth.id'

export const POCKETBASE_ORDERS_UPDATE_RULE =
  '@request.auth.id != "" && (@request.auth.role = "admin" || user_id = @request.auth.id)'

/**
 * Field teks opsional pada koleksi `orders` (selain name, phone, address, city):
 * - `province` — provinsi penerima
 * - `postal_code` — kode pos
 * Lokasi juga disalin ke baris kedua `address` & `city` saat checkout agar label/admin tetap lengkap.
 */
export const POCKETBASE_ORDERS_SHIPPING_LOCATION_FIELDS = ["province", "postal_code"] as const

/** Nilai `service` pada koleksi `shipping_rates` (Select di PocketBase harus mencakup semua ini). */
/** Koleksi `hero_slides` — slider full frame beranda. Detail field: heroSlidesPocketBaseSetup.ts */
export const POCKETBASE_HERO_SLIDES_LIST_RULE =
  '@request.auth.role = "admin" || is_active = true'

export const POCKETBASE_HERO_SLIDES_VIEW_RULE =
  '@request.auth.role = "admin" || is_active = true'

export const POCKETBASE_SHIPPING_RATE_SERVICE_VALUES = [
  "same_day",
  "next_day",
  "reguler",
  "ekonomi",
] as const
