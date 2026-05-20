export type Expedition = {
  id: string
  name: string
  // URL template, e.g. "https://cekresi.com/?courier=jne&awb={resi}"
  // or "https://tracking.example.com/{resi}"
  tracking_url_template?: string
  /** Logo untuk label pengiriman (file di PocketBase). */
  logo?: string
  is_active?: boolean
}

const DEFAULT_QUERY_KEY = "awb"

// Build a landing tracking URL (without resi). This is useful if you want users
// to open the courier tracking page and manually input the tracking number.
export function buildTrackingLandingUrl(template: string): string {
  const t = (template || "").trim()
  if (!t) return t

  // If template contains {resi}, strip it.
  const withoutResi = t.replaceAll("{resi}", "")

  // Clean up common endings.
  return withoutResi
    .replaceAll("&&", "&")
    .replaceAll("?&", "?")
    .replace(/\?$/, "")
    .replace(/&$/, "")
}

// Build a tracking URL from a template.
// Supported:
// - contains "{resi}" -> will replace with URL-encoded resi
// - already contains common query keys (awb/resi/waybill/tracking) -> will replace value
// - otherwise will append "?awb=<resi>" (or "&awb=<resi>" if query already exists)
export function buildTrackingUrl(template: string, resi: string): string {
  const t = (template || "").trim()
  const r = (resi || "").trim()
  if (!t || !r) return t

  const encoded = encodeURIComponent(r)

  if (t.includes("{resi}")) {
    return t.replaceAll("{resi}", encoded)
  }

  // Replace common query keys if present.
  const keys = ["awb", "resi", "waybill", "tracking", "no_resi", "nomor_resi", "receipt"]
  for (const key of keys) {
    const re = new RegExp(`([?&]${key}=)([^&]*)`, "i")
    if (re.test(t)) {
      return t.replace(re, `$1${encoded}`)
    }
  }

  // If URL ends with '=', treat as a param value placeholder.
  if (t.endsWith("=")) {
    return `${t}${encoded}`
  }

  // Otherwise append default query param.
  const join = t.includes("?") ? (t.endsWith("?") || t.endsWith("&") ? "" : "&") : "?"
  return `${t}${join}${DEFAULT_QUERY_KEY}=${encoded}`
}
