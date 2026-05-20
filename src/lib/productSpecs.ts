/** Baris spesifikasi fleksibel (multi-bahasa) disimpan sebagai JSON teks di `specs_json`. */

export type ProductSpecRow = {
  label_id: string
  label_en: string
  value_id: string
  value_en: string
}

export function parseProductSpecs(raw: unknown): ProductSpecRow[] {
  if (raw == null) return []
  let text = ""
  if (typeof raw === "string") text = raw.trim()
  else return []
  if (!text) return []
  try {
    const j = JSON.parse(text) as unknown
    if (!Array.isArray(j)) return []
    return j
      .map((row) => {
        const o = (row && typeof row === "object" ? row : {}) as Record<string, unknown>
        return {
          label_id: String(o.label_id ?? o.label ?? "").trim(),
          label_en: String(o.label_en ?? "").trim(),
          value_id: String(o.value_id ?? o.value ?? "").trim(),
          value_en: String(o.value_en ?? "").trim(),
        }
      })
      .filter((r) => (r.label_id || r.label_en) && (r.value_id || r.value_en))
  } catch {
    return []
  }
}

export function stringifyProductSpecs(rows: ProductSpecRow[]): string {
  const cleaned = rows.filter((r) => (r.label_id || r.label_en) && (r.value_id || r.value_en))
  return JSON.stringify(cleaned)
}

export function specRowLabel(row: ProductSpecRow, lang: "EN" | "ID"): string {
  if (lang === "EN") return row.label_en || row.label_id || "—"
  return row.label_id || row.label_en || "—"
}

export function specRowValue(row: ProductSpecRow, lang: "EN" | "ID"): string {
  if (lang === "EN") return row.value_en || row.value_id || "—"
  return row.value_id || row.value_en || "—"
}

export type ListingStatus = "active" | "inactive" | "preorder"

export function normalizeListingStatus(v: unknown): ListingStatus {
  const s = String(v || "").toLowerCase().trim()
  if (s === "inactive" || s === "nonaktif") return "inactive"
  if (s === "preorder" || s === "po") return "preorder"
  return "active"
}

export function isActiveFromListingStatus(status: ListingStatus): boolean {
  return status !== "inactive"
}
