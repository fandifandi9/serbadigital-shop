import { pb } from "@/lib/pocketbase"

/**
 * Mitra B2B — koleksi PocketBase (setup via /api/setup/b2b-collections).
 *
 * b2b_tiers: slug, name, description, sort_order, is_active
 * b2b_applications: user, company_name, phone, city, address, business_type,
 *   npwp, ktp_number (opsional), status pending|approved|rejected, admin_note, tier (set saat approve)
 * b2b_profiles: user, tier, company_name, phone, city, status active|suspended, approved_at
 * b2b_product_prices: product, tier, price (harga fix per produk per tier, tanpa varian)
 *
 * products (tambahan): b2b_stock_min (number), show_in_b2b_catalog (bool)
 */

export const B2B_COLLECTIONS = {
  tiers: "b2b_tiers",
  applications: "b2b_applications",
  profiles: "b2b_profiles",
  prices: "b2b_product_prices",
} as const

export type B2bApplicationStatus = "pending" | "approved" | "rejected"
export type B2bProfileStatus = "active" | "suspended"

export type B2bTier = {
  id: string
  slug: string
  name: string
  description?: string
  sort_order?: number
  is_active?: boolean
}

export type B2bApplication = {
  id: string
  user: string
  company_name?: string
  phone?: string
  city?: string
  address?: string
  business_type?: string
  npwp?: string
  ktp_number?: string
  status: B2bApplicationStatus
  tier?: string
  admin_note?: string
  reviewed_at?: string
  created: string
  expand?: { user?: { id: string; name?: string; email?: string } }
}

export type B2bProfile = {
  id: string
  user: string
  tier: string
  company_name?: string
  phone?: string
  city?: string
  status: B2bProfileStatus
  approved_at?: string
  expand?: {
    tier?: B2bTier
    user?: { id: string; name?: string; email?: string }
  }
}

export type B2bProductPrice = {
  id: string
  product: string
  tier: string
  price: number
  is_active?: boolean
  expand?: { product?: B2bCatalogProduct }
}

export type B2bCatalogProduct = {
  id: string
  name_id?: string
  name_en?: string
  image?: string[]
  stock?: number
  b2b_stock_min?: number
  show_in_b2b_catalog?: boolean
  sku?: string
}

export async function fetchB2bTiers(activeOnly = true): Promise<B2bTier[]> {
  try {
    const filter = activeOnly ? "is_active = true" : ""
    return await pb.collection(B2B_COLLECTIONS.tiers).getFullList<B2bTier>({
      filter,
      sort: "sort_order,name",
    })
  } catch {
    return []
  }
}

export async function fetchB2bProfileByUser(userId: string): Promise<B2bProfile | null> {
  try {
    const list = await pb.collection(B2B_COLLECTIONS.profiles).getList<B2bProfile>(1, 1, {
      filter: `user = "${userId}"`,
      expand: "tier,user",
    })
    return list.items[0] ?? null
  } catch {
    return null
  }
}

function sortB2bByCreated<T extends { created?: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => String(b.created || "").localeCompare(String(a.created || "")))
}

export async function fetchPendingB2bApplication(userId: string): Promise<B2bApplication | null> {
  try {
    const list = await pb.collection(B2B_COLLECTIONS.applications).getFullList<B2bApplication>({
      filter: `user = "${userId}" && status = "pending"`,
    })
    return sortB2bByCreated(list)[0] ?? null
  } catch {
    return null
  }
}

export async function fetchUserB2bApplicationHistory(userId: string): Promise<B2bApplication[]> {
  try {
    const list = await pb.collection(B2B_COLLECTIONS.applications).getFullList<B2bApplication>({
      filter: `user = "${userId}"`,
    })
    return sortB2bByCreated(list)
  } catch {
    return []
  }
}

export function tierLabel(tier?: B2bTier | null, fallback = "—"): string {
  return tier?.name?.trim() || fallback
}
