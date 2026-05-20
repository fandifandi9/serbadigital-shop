import type PocketBase from "pocketbase"
import { AFFILIATE_COLLECTIONS, type AffiliateProfile } from "@/lib/affiliate"
import { createAffiliateProductPick, formatPocketBasePickError } from "@/lib/affiliatePickCreate"
import { pb, pocketBaseAuthorizationHeader } from "@/lib/pocketbase"

/**
 * affiliate_product_picks — produk yang affiliate pilih untuk dipromosikan.
 *   affiliate (relation affiliate_profiles, required)
 *   product (relation products, required)
 *   unique: affiliate + product
 */
export const AFFILIATE_PICKS_COLLECTION = "affiliate_product_picks" as const

export type AffiliateProductPick = {
  id: string
  affiliate: string
  product: string
  created?: string
}

function escapeFilterValue(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')
}

export async function fetchAffiliatePickedProductIds(
  affiliateProfileId: string,
  clientPb: PocketBase = pb
): Promise<string[]> {
  if (!affiliateProfileId?.trim()) return []
  try {
    const rows = await clientPb
      .collection(AFFILIATE_PICKS_COLLECTION)
      .getFullList<AffiliateProductPick>({
        filter: `affiliate = "${escapeFilterValue(affiliateProfileId)}"`,
        fields: "product",
      })
    return rows.map((r) => String(r.product || "").trim()).filter(Boolean)
  } catch {
    return []
  }
}

export async function affiliateHasPickedProduct(
  clientPb: PocketBase,
  affiliateProfileId: string,
  productId: string
): Promise<boolean> {
  if (!affiliateProfileId?.trim() || !productId?.trim()) return false
  try {
    const list = await clientPb.collection(AFFILIATE_PICKS_COLLECTION).getList<AffiliateProductPick>(1, 1, {
      filter: `affiliate = "${escapeFilterValue(affiliateProfileId)}" && product = "${escapeFilterValue(productId)}"`,
    })
    return list.items.length > 0
  } catch {
    return false
  }
}

export type PickAffiliateProductResult = {
  ok: boolean
  error?: string
  hint?: string
  already?: boolean
}

export async function pickAffiliateProductViaApi(
  productId: string
): Promise<PickAffiliateProductResult> {
  const auth = pocketBaseAuthorizationHeader()
  if (!auth) return { ok: false, error: "Silakan login ulang." }
  try {
    const res = await fetch("/api/affiliate/products/pick", {
      method: "POST",
      headers: { Authorization: auth, "Content-Type": "application/json" },
      body: JSON.stringify({ productId }),
    })
    const data = (await res.json()) as {
      error?: string
      hint?: string
      already?: boolean
    }
    if (!res.ok) {
      return {
        ok: false,
        error: data.error || `Gagal (${res.status})`,
        hint: data.hint,
      }
    }
    return { ok: true, already: data.already }
  } catch {
    return { ok: false, error: "Koneksi gagal." }
  }
}

/** Fallback langsung ke PocketBase (jika API gagal). */
export async function pickAffiliateProductDirect(
  affiliateProfileId: string,
  productId: string
): Promise<PickAffiliateProductResult> {
  try {
    await createAffiliateProductPick(pb, affiliateProfileId, productId)
    return { ok: true }
  } catch (err) {
    return { ok: false, error: formatPocketBasePickError(err) }
  }
}

export async function unpickAffiliateProductViaApi(productId: string): Promise<{ ok: boolean; error?: string }> {
  const auth = pocketBaseAuthorizationHeader()
  if (!auth) return { ok: false, error: "Silakan login ulang." }
  try {
    const res = await fetch("/api/affiliate/products/pick", {
      method: "DELETE",
      headers: { Authorization: auth, "Content-Type": "application/json" },
      body: JSON.stringify({ productId }),
    })
    const data = (await res.json()) as { error?: string }
    if (!res.ok) return { ok: false, error: data.error || `Gagal (${res.status})` }
    return { ok: true }
  } catch {
    return { ok: false, error: "Koneksi gagal." }
  }
}

export async function assertAffiliateProfileActive(
  clientPb: PocketBase,
  userId: string
): Promise<AffiliateProfile | null> {
  try {
    const list = await clientPb
      .collection(AFFILIATE_COLLECTIONS.profiles)
      .getList<AffiliateProfile>(1, 1, {
        filter: `user = "${escapeFilterValue(userId)}" && status = "active"`,
      })
    return list.items[0] ?? null
  } catch {
    return null
  }
}
