import { NextResponse } from "next/server"
import { releaseExpiredStockReservations } from "@/lib/stockReservation"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"

export const runtime = "nodejs"

function cronSecret(): string {
  return (
    process.env.STOCK_CRON_SECRET?.trim() ||
    process.env.AFFILIATE_CRON_SECRET?.trim() ||
    ""
  )
}

export async function POST(req: Request) {
  const secret = cronSecret()
  if (!secret) {
    return NextResponse.json({ error: "STOCK_CRON_SECRET belum di-set" }, { status: 500 })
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
    const result = await releaseExpiredStockReservations(pb)
    return NextResponse.json({ ok: true, ...result })
  } catch (err) {
    console.error("CRON release-stock-reservations:", err)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    path: "/api/cron/release-stock-reservations",
    method: "POST",
  })
}
