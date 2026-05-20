import { pb } from "./pocketbase"

/** PocketBase collection name — buat koleksi ini di PocketBase dengan field: name_id, name_en, slug, image (file), sort_order (number), is_active (bool) */
export const CATEGORIES_COLLECTION = "categories"

export type CategoryRecord = {
  id: string
  name_id?: string
  name_en?: string
  slug?: string
  sort_order?: number
  is_active?: boolean
  image?: string
  created?: string
}

export function slugifyCategoryKey(name: string): string {
  return (
    name
      .toLowerCase()
      .trim()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9\s-]/g, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "") || "kategori"
  )
}

/** Nilai ini disimpan ke field products.category untuk filter konsisten */
export function categoryProductKey(record: Pick<CategoryRecord, "slug" | "name_id">): string {
  const s = record.slug?.trim()
  if (s) return s
  return slugifyCategoryKey(record.name_id || "")
}

export function categoryLangLabel(record: CategoryRecord, lang: string): string {
  const id = record.name_id?.trim()
  const en = record.name_en?.trim()
  if (lang === "EN") return en || id || record.slug?.trim() || ""
  return id || en || record.slug?.trim() || ""
}

export async function fetchActiveCategoriesSorted(): Promise<CategoryRecord[]> {
  try {
    return await pb.collection(CATEGORIES_COLLECTION).getFullList<CategoryRecord>({
      filter: "is_active = true",
      sort: "sort_order,name_id",
    })
  } catch {
    return []
  }
}

export async function fetchAllCategoriesAdmin(): Promise<CategoryRecord[]> {
  return pb.collection(CATEGORIES_COLLECTION).getFullList<CategoryRecord>({
    sort: "sort_order,name_id,-created",
  })
}

/** Hitung produk aktif per kategori (field category = slug/key) */
export async function countActiveProductsForCategory(categoryKey: string): Promise<number> {
  const escaped = categoryKey.replaceAll('"', '\\"')
  try {
    const res = await pb.collection("products").getList(1, 1, {
      filter: `is_active = true && category = "${escaped}"`,
    })
    return Number(res.totalItems) || 0
  } catch {
    return 0
  }
}

export function escapePbString(value: string) {
  return value.replaceAll('"', '\\"')
}
