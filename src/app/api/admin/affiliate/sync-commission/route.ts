import { NextResponse } from "next/server"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"
import { verifyAdminBearer } from "@/lib/adminApiAuth"
import { tryRecordAffiliateCommissionsForOrder } from "@/lib/affiliateCommissions"

export const runtime = "nodejs"

export async function POST(req: Request) {
  try {
    const isAdmin = await verifyAdminBearer(req)
    if (!isAdmin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = (await req.json()) as { orderId?: string }
    const orderId = String(body.orderId || "").trim()
    if (!orderId) {
      return NextResponse.json({ error: "orderId wajib" }, { status: 400 })
    }

    const pb = createServerPocketBase()
    const ok = await ensurePocketBaseAdmin(pb)
    if (!ok) {
      return NextResponse.json({ error: "PocketBase admin tidak dikonfigurasi" }, { status: 500 })
    }

    const result = await tryRecordAffiliateCommissionsForOrder(pb, orderId, "admin-api-sync")
    return NextResponse.json({ ok: true, ...result })
  } catch (err) {
    console.error("ADMIN AFFILIATE SYNC COMMISSION:", err)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
