import { NextRequest, NextResponse } from "next/server"
import PocketBase from "pocketbase"
import {
  resolveAffiliateProfileByReferralCode,
  tryRecordAffiliateCommissionsForOrder,
} from "@/lib/affiliateCommissions"
import { isReferredOrderPaid } from "@/lib/affiliateOrderFetch"
import { createServerPocketBase, ensurePocketBaseAdmin, PB_URL_SERVER } from "@/lib/pocketbaseServer"

export const runtime = "nodejs"

/**
 * Lampirkan affiliate ke pesanan (admin PB — field sering tidak bisa di-set dari client saat create).
 * Body: { ref: string }
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const authHeader = req.headers.get("authorization") || ""
    const token = authHeader.replace(/^Bearer\s+/i, "").trim()
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const userPb = new PocketBase(PB_URL_SERVER)
    userPb.authStore.save(token)
    try {
      await userPb.collection("users").authRefresh()
    } catch {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const userId = String(userPb.authStore.model?.id || "").trim()
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id: orderId } = await params
    if (!orderId?.trim()) {
      return NextResponse.json({ error: "Order id tidak valid" }, { status: 400 })
    }

    const body = (await req.json()) as { ref?: string }
    const ref = String(body.ref || "").trim()
    if (!ref) {
      return NextResponse.json({ error: "ref wajib" }, { status: 400 })
    }

    const order = await userPb.collection("orders").getOne<{
      id: string
      user_id?: string
      payment_status?: string
      affiliate_profile?: string
      affiliate_referral_code?: string
    }>(orderId)

    if (String(order.user_id || "").trim() !== userId) {
      return NextResponse.json({ error: "Akses ditolak" }, { status: 403 })
    }

    const adminPb = createServerPocketBase()
    if (!(await ensurePocketBaseAdmin(adminPb))) {
      return NextResponse.json({ error: "PocketBase admin tidak dikonfigurasi" }, { status: 500 })
    }

    const resolved = await resolveAffiliateProfileByReferralCode(adminPb, ref, userId)
    if (!resolved) {
      return NextResponse.json({ error: "Kode referral tidak valid atau self-referral" }, { status: 400 })
    }

    const updated = await adminPb.collection("orders").update(orderId, {
      affiliate_profile: resolved.profileId,
      affiliate_referral_code: resolved.code,
    })

    let commission: { created: number; skipped: boolean; reason?: string } | null = null
    if (isReferredOrderPaid(updated)) {
      commission = await tryRecordAffiliateCommissionsForOrder(adminPb, orderId, "attach-affiliate")
    }

    return NextResponse.json({
      ok: true,
      orderId,
      affiliate_profile: resolved.profileId,
      affiliate_referral_code: updated.affiliate_referral_code,
      commission,
    })
  } catch (err) {
    console.error("ATTACH AFFILIATE:", err)
    return NextResponse.json({ error: "Gagal melampirkan affiliate" }, { status: 500 })
  }
}
