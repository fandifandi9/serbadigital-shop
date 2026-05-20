import type PocketBase from "pocketbase"
import { AFFILIATE_COLLECTIONS } from "@/lib/affiliate"

export const AFFILIATE_CLICKS_COLLECTION = "affiliate_clicks"

export type AffiliateClick = {
  id: string
  affiliate?: string
  product?: string
  referral_code?: string
  path?: string
  created?: string
}

function escapeFilterValue(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')
}

export function productIdFromPath(path: string): string | null {
  const m = path.match(/\/products\/([^/?#]+)/i)
  return m?.[1]?.trim() || null
}

export async function recordAffiliateClick(
  pb: PocketBase,
  input: { affiliateProfileId: string; referralCode: string; productId?: string; path?: string }
): Promise<void> {
  await pb.collection(AFFILIATE_CLICKS_COLLECTION).create({
    affiliate: input.affiliateProfileId,
    referral_code: input.referralCode,
    ...(input.productId ? { product: input.productId } : {}),
    ...(input.path ? { path: input.path.slice(0, 500) } : {}),
  })
}

export async function resolveAffiliateProfileIdByCode(
  pb: PocketBase,
  referralCode: string
): Promise<string | null> {
  const code = referralCode.trim()
  if (!code) return null
  const variants = [...new Set([code, code.toUpperCase(), code.toLowerCase()])]
  for (const variant of variants) {
    try {
      const profile = await pb
        .collection(AFFILIATE_COLLECTIONS.profiles)
        .getFirstListItem<{ id: string }>(
          `referral_code = "${escapeFilterValue(variant)}" && status = "active"`
        )
      return profile.id
    } catch {
      /* coba varian berikutnya */
    }
  }
  try {
    const list = await pb
      .collection(AFFILIATE_COLLECTIONS.profiles)
      .getFullList<{ id: string; referral_code?: string; status?: string }>({
        filter: 'status = "active"',
      })
    const match = list.find(
      (p) => String(p.referral_code || "").trim().toLowerCase() === code.toLowerCase()
    )
    return match?.id ?? null
  } catch {
    return null
  }
}

const CLICK_DEDUPE_MINUTES = 30

/** Hindari double-count: klik sama (affiliate+path) dalam 30 menit terakhir. */
export async function hasRecentClick(
  pb: PocketBase,
  affiliateProfileId: string,
  path: string
): Promise<boolean> {
  const since = new Date(Date.now() - CLICK_DEDUPE_MINUTES * 60 * 1000).toISOString()
  const pathEsc = escapeFilterValue(path.slice(0, 500))
  try {
    const list = await pb.collection(AFFILIATE_CLICKS_COLLECTION).getList(1, 1, {
      filter: `affiliate = "${escapeFilterValue(affiliateProfileId)}" && path = "${pathEsc}" && created >= "${since.replace(/"/g, '\\"')}"`,
    })
    return list.items.length > 0
  } catch {
    return false
  }
}

export type AffiliateClickStats = {
  totalClicks: number
  byProduct: Record<string, number>
}

export async function fetchAffiliateClickStats(
  pb: PocketBase,
  affiliateProfileId: string
): Promise<AffiliateClickStats> {
  const rows = await pb.collection(AFFILIATE_CLICKS_COLLECTION).getFullList<AffiliateClick>({
    filter: `affiliate = "${escapeFilterValue(affiliateProfileId)}"`,
    fields: "id,product",
  })
  const byProduct: Record<string, number> = {}
  for (const row of rows) {
    const pid = String(row.product || "").trim()
    if (pid) byProduct[pid] = (byProduct[pid] || 0) + 1
  }
  return { totalClicks: rows.length, byProduct }
}
