/** Branding & URL situs — satu sumber untuk logo, nama, dan SEO. */
export const BRAND_NAME = "SERBADIGITAL.ID"
export const BRAND_SHORT = "Serbadigital"
export const BRAND_DESCRIPTION =
  "Belanja kamera, drone, gadget, dan aksesori — mudah, aman, dan terpercaya di SERBADIGITAL.ID."

/** Judul & deskripsi homepage untuk SEO marketplace (Google / sosial). */
export const HOME_SEO_TITLE = "Toko Kamera, Drone & Gadget Terpercaya"
export const HOME_SEO_DESCRIPTION =
  "Belanja kamera, drone, tripod, audio & aksesori digital dengan harga transparan, stok jelas, dan pengiriman aman di SERBADIGITAL.ID."

/** Domain canonical production (tanpa trailing slash). Ganti jika memakai www. */
export const PRODUCTION_SITE_URL = "https://serbadigitalid.com"

/** Ikon fallback bila belum ada logo toko di pengaturan admin. */
export const BRAND_ICON_PATH = "/icons/icon.svg"
export const BRAND_ICON_MASKABLE_PATH = "/icons/icon-maskable.svg"

/** OG / Twitter Card default — PNG 1200×630 dari /api/og-image */
export const DEFAULT_OG_IMAGE_PATH = "/api/og-image"
export const OG_IMAGE_WIDTH = 1200
export const OG_IMAGE_HEIGHT = 630

const LOCAL_DEV_URL = "http://localhost:3000"

function isLocalhostUrl(url: string): boolean {
  return /localhost|127\.0\.0\.1/i.test(url)
}

function normalizeSiteUrl(raw: string): string {
  const trimmed = raw.replace(/\/$/, "")
  if (process.env.NODE_ENV === "production" && isLocalhostUrl(trimmed)) {
    console.warn(
      "[siteUrl] Env URL menunjuk ke localhost di production; memakai PRODUCTION_SITE_URL.",
    )
    return PRODUCTION_SITE_URL
  }
  return trimmed
}

/**
 * Base URL situs untuk sitemap, robots, metadataBase, canonical, JSON-LD.
 * Prioritas: NEXT_PUBLIC_APP_URL → NEXT_PUBLIC_SITE_URL → SITE_URL → Vercel → production canonical → dev localhost.
 */
export function siteUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    process.env.SITE_URL?.trim()

  if (raw) return normalizeSiteUrl(raw)

  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL.replace(/\/$/, "")}`
  }

  if (process.env.NODE_ENV === "production") {
    return PRODUCTION_SITE_URL
  }

  return LOCAL_DEV_URL
}

export function absoluteUrl(path: string): string {
  const base = siteUrl()
  const p = path.startsWith("/") ? path : `/${path}`
  return `${base}${p}`
}
