import { productIdFromPath } from "@/lib/affiliateClicks"

const SESSION_LANDING_PREFIX = "serba_aff_click_landing:"

/** Kunci: 1 klik nyata = 1 buka link dengan ?ref= per sesi tab (bukan tiap navigasi halaman). */
function landingSessionKey(ref: string): string {
  return `${SESSION_LANDING_PREFIX}${ref.trim().toUpperCase()}`
}

let inFlight = false

/**
 * Catat 1 klik saat pengunjung pertama kali membuka link dengan ?ref= di URL.
 * Jangan panggil saat hanya localStorage ref tanpa ?ref= (itu penyebab klik 2–3x).
 */
export async function trackAffiliateLandingClick(
  refFromUrl: string,
  path?: string
): Promise<boolean> {
  if (typeof window === "undefined") return false
  const ref = refFromUrl.trim()
  if (!ref) return false

  const key = landingSessionKey(ref)
  try {
    if (window.sessionStorage.getItem(key)) return false
    window.sessionStorage.setItem(key, "1")
  } catch {
    /* ignore */
  }

  if (inFlight) return false
  inFlight = true

  const pathname = path || window.location.pathname
  const productId = productIdFromPath(pathname) || undefined

  try {
    const res = await fetch("/api/affiliate/track-visit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ref,
        path: pathname,
        productId,
        landing: true,
      }),
    })
    return res.ok
  } catch {
    try {
      window.sessionStorage.removeItem(key)
    } catch {
      /* ignore */
    }
    return false
  } finally {
    inFlight = false
  }
}
