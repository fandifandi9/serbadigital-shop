import { NextResponse } from "next/server"
import { confirmEligibleAffiliateCommissions } from "@/lib/affiliateCommissions"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"

export const runtime = "nodejs"

/**
 * Cron: konfirmasi komisi pending yang sudah lewat hold_days.
 * Header: Authorization: Bearer {AFFILIATE_CRON_SECRET}
 */
export async function POST(req: Request) {
  const secret = process.env.AFFILIATE_CRON_SECRET?.trim()
  if (!secret) {
    return NextResponse.json({ error: "AFFILIATE_CRON_SECRET belum di-set" }, { status: 500 })
  }

  const auth = req.headers.get("authorization") || ""
  const token = auth.replace(/^Bearer\s+/i, "").trim()
  if (token !== secret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const pb = createServerPocketBase()
  const ok = await ensurePocketBaseAdmin(pb)
  if (!ok) {
    return NextResponse.json({ error: "PocketBase admin tidak terkonfigurasi" }, { status: 500 })
  }

  try {
    const result = await confirmEligibleAffiliateCommissions(pb)
    return NextResponse.json({ ok: true, ...result })
  } catch (err) {
    console.error("CRON affiliate-commissions:", err)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

export async function GET() {
  return NextResponse.json({ ok: true, path: "/api/cron/affiliate-commissions", method: "POST" })
}
