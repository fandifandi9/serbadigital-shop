/** Branding & URL situs — satu sumber untuk logo, nama, dan SEO. */
export const BRAND_NAME = "SERBADIGITAL.ID"
export const BRAND_SHORT = "Serbadigital"
export const BRAND_DESCRIPTION =
  "Belanja kamera, drone, gadget, dan aksesori — mudah, aman, dan terpercaya di SERBADIGITAL.ID."

/** Ikon fallback bila belum ada logo toko di pengaturan admin. */
export const BRAND_ICON_PATH = "/icons/icon.svg"
export const BRAND_ICON_MASKABLE_PATH = "/icons/icon-maskable.svg"

export function siteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_APP_URL?.trim()
  if (raw) return raw.replace(/\/$/, "")
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`
  return "http://localhost:3000"
}

export function absoluteUrl(path: string): string {
  const base = siteUrl()
  const p = path.startsWith("/") ? path : `/${path}`
  return `${base}${p}`
}
