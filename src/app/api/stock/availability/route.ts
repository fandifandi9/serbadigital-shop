import { NextResponse } from "next/server"
import { fetchAvailableLimitsForLines, type StockReservationLine } from "@/lib/stockReservation"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"

export const runtime = "nodejs"

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { lines?: StockReservationLine[]; excludeOrderId?: string }
    const lines = Array.isArray(body.lines) ? body.lines : []
    if (!lines.length) {
      return NextResponse.json({ limits: {} })
    }

    const pb = createServerPocketBase()
    const ok = await ensurePocketBaseAdmin(pb)
    if (!ok) {
      return NextResponse.json({ error: "Server PocketBase tidak siap" }, { status: 500 })
    }

    const limits = await fetchAvailableLimitsForLines(pb, lines, body.excludeOrderId)
    return NextResponse.json({ limits })
  } catch (err) {
    console.error("stock/availability:", err)
    return NextResponse.json({ error: "Gagal memuat ketersediaan stok" }, { status: 500 })
  }
}
