import { NextResponse } from "next/server"
import { verifyAdminBearer } from "@/lib/adminApiAuth"
import { syncAllMissingAffiliateCommissions } from "@/lib/affiliateCommissions"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"

export const runtime = "nodejs"

/** Admin: sinkron komisi dari semua pesanan yang punya data affiliate. */
export async function POST(req: Request) {
  try {
    const isAdmin = await verifyAdminBearer(req)
    if (!isAdmin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const pb = createServerPocketBase()
    const ok = await ensurePocketBaseAdmin(pb)
    if (!ok) {
      return NextResponse.json({ error: "PocketBase admin tidak dikonfigurasi" }, { status: 500 })
    }

    const result = await syncAllMissingAffiliateCommissions(pb)
    return NextResponse.json({ ok: true, ...result })
  } catch (err) {
    console.error("SYNC ALL AFFILIATE COMMISSIONS:", err)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
