/**
 * PocketBase / JSON kadang mengirim boolean sebagai string ("true"/"false").
 * `Boolean("false")` di JavaScript = **true** (string non-kosong). Fungsi ini menghindari itu.
 */
export function parseBoolLoose(value: unknown): boolean {
  if (value === true || value === 1) return true
  if (value === false || value === 0 || value === null || value === undefined) return false
  const s = String(value).trim().toLowerCase()
  if (s === "true" || s === "1" || s === "yes" || s === "on") return true
  if (s === "false" || s === "0" || s === "no" || s === "" || s === "off") return false
  return false
}
