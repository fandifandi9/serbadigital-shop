import type PocketBase from "pocketbase"
import { AFFILIATE_PICKS_COLLECTION } from "@/lib/affiliateProductPicks"

type PbFieldError = { message?: string }

export function formatPocketBasePickError(err: unknown): string {
  const e = err as {
    message?: string
    data?: Record<string, PbFieldError>
    response?: { data?: Record<string, PbFieldError> }
  }
  const data = e.data || e.response?.data || {}
  const fieldMsgs = Object.entries(data)
    .map(([key, val]) => `${key}: ${val?.message || "invalid"}`)
    .filter((s) => !s.endsWith("undefined"))
  if (fieldMsgs.length) return fieldMsgs.join(" · ")
  return e.message || "Gagal menyimpan pilihan produk"
}

/**
 * Buat baris affiliate_product_picks — coba beberapa bentuk field (skema PB sering beda nama).
 */
export async function createAffiliateProductPick(
  clientPb: PocketBase,
  affiliateProfileId: string,
  productId: string
): Promise<void> {
  const payloads: Record<string, unknown>[] = [
    { affiliate: affiliateProfileId, product: productId },
    { affiliate: affiliateProfileId, product: [productId] },
    { affiliate_profile: affiliateProfileId, product: productId },
    { affiliate: affiliateProfileId, products: productId },
    { affiliate: affiliateProfileId, products: [productId] },
  ]

  let lastErr: unknown
  for (const payload of payloads) {
    try {
      await clientPb.collection(AFFILIATE_PICKS_COLLECTION).create(payload)
      return
    } catch (err) {
      lastErr = err
      const status = (err as { status?: number })?.status
      if (status === 400) continue
      throw err
    }
  }
  throw lastErr
}
