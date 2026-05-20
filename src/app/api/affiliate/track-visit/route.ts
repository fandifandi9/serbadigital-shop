import { NextResponse } from "next/server"
import {
  hasRecentClick,
  recordAffiliateClick,
  productIdFromPath,
  resolveAffiliateProfileIdByCode,
} from "@/lib/affiliateClicks"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"

export const runtime = "nodejs"

/**
 * Catat kunjungan lewat link ?ref= (publik, tanpa login).
 * Body: { ref: string, path?: string, productId?: string }
 */
export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      ref?: string
      path?: string
      productId?: string
      landing?: boolean
    }
    const ref = String(body.ref || "").trim()
    if (!ref) {
      return NextResponse.json({ error: "ref wajib" }, { status: 400 })
    }

    const pb = createServerPocketBase()
    const ok = await ensurePocketBaseAdmin(pb)
    if (!ok) {
      return NextResponse.json({ error: "Server tidak siap" }, { status: 500 })
    }

    const profileId = await resolveAffiliateProfileIdByCode(pb, ref)
    if (!profileId) {
      return NextResponse.json({ ok: false, skipped: true, reason: "invalid_ref" })
    }

    const path = String(body.path || "").trim()
    const productId = String(body.productId || "").trim() || productIdFromPath(path) || undefined

    if (path && (await hasRecentClick(pb, profileId, path))) {
      return NextResponse.json({ ok: true, deduped: true })
    }

    try {
      await recordAffiliateClick(pb, {
        affiliateProfileId: profileId,
        referralCode: ref,
        productId,
        path: path || undefined,
      })
    } catch (clickErr) {
      const msg = String(clickErr instanceof Error ? clickErr.message : clickErr)
      if (msg.includes("404") || msg.toLowerCase().includes("collection")) {
        return NextResponse.json({
          ok: false,
          skipped: true,
          reason: "collection_missing",
          hint: "Buat koleksi affiliate_clicks di PocketBase",
        })
      }
      throw clickErr
    }

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error("AFFILIATE TRACK VISIT:", err)
    return NextResponse.json({ error: "Gagal mencatat kunjungan" }, { status: 500 })
  }
}
