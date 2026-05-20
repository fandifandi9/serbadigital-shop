/**
 * Buat koleksi `hero_slides` di PocketBase Admin → Collections → New collection.
 * Nama koleksi harus persis: hero_slides
 */

export const HERO_SLIDES_PB_FIELDS = [
  { name: "image", type: "file", maxSelect: 1, maxSize: 8388608, mimeTypes: ["image/jpeg", "image/png", "image/webp"] },
  { name: "title_id", type: "text", max: 120 },
  { name: "title_en", type: "text", max: 120 },
  { name: "alt_id", type: "text", max: 200 },
  { name: "alt_en", type: "text", max: 200 },
  { name: "link_url", type: "url" },
  { name: "sort_order", type: "number" },
  { name: "is_active", type: "bool" },
  { name: "object_position", type: "text", max: 40 },
] as const

/** API Rules — salin ke tab API Rules koleksi hero_slides */
export const HERO_SLIDES_PB_API_RULES = {
  list: `@request.auth.role = "admin" || is_active = true`,
  view: `@request.auth.role = "admin" || is_active = true`,
  create: `@request.auth.role = "admin"`,
  update: `@request.auth.role = "admin"`,
  delete: `@request.auth.role = "admin"`,
} as const

export const HERO_SLIDES_PB_SETUP_HINT_ID =
  "Koleksi hero_slides belum ada. Buka halaman ini lagi setelah mengisi POCKETBASE_ADMIN_EMAIL dan POCKETBASE_ADMIN_PASSWORD di .env, lalu klik «Siapkan koleksi otomatis» — atau buat manual di PocketBase (lihat field di file ini)."
