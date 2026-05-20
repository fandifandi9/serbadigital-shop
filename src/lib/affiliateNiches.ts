export const AFFILIATE_CONTENT_NICHES = [
  { value: "gadget_tech", labelId: "Gadget & Teknologi", labelEn: "Gadget & Tech" },
  { value: "lifestyle", labelId: "Lifestyle", labelEn: "Lifestyle" },
  { value: "fashion", labelId: "Fashion & Beauty", labelEn: "Fashion & Beauty" },
  { value: "gaming", labelId: "Gaming", labelEn: "Gaming" },
  { value: "parenting", labelId: "Parenting & Keluarga", labelEn: "Parenting & Family" },
  { value: "education", labelId: "Edukasi & Tutorial", labelEn: "Education & Tutorials" },
  { value: "finance", labelId: "Keuangan & Bisnis", labelEn: "Finance & Business" },
  { value: "food", labelId: "Kuliner", labelEn: "Food & Culinary" },
  { value: "travel", labelId: "Travel", labelEn: "Travel" },
  { value: "other", labelId: "Lainnya", labelEn: "Other" },
] as const

export function nicheLabel(value: string | undefined, en = false): string {
  const row = AFFILIATE_CONTENT_NICHES.find((n) => n.value === value)
  if (!row) return value || "—"
  return en ? row.labelEn : row.labelId
}
