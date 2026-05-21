import { NextResponse } from "next/server"
import { getAuthenticatedUserId } from "@/lib/apiSecurity"
import { createStockReservations, type StockReservationLine } from "@/lib/stockReservation"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"

export const runtime = "nodejs"

export async function POST(req: Request) {
  const userId = await getAuthenticatedUserId(req.headers.get("authorization"))
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const body = (await req.json()) as { orderId?: string; items?: StockReservationLine[] }
    const orderId = String(body.orderId || "").trim()
    const items = Array.isArray(body.items) ? body.items : []
    if (!orderId || !items.length) {
      return NextResponse.json({ error: "orderId dan items wajib" }, { status: 400 })
    }

    const pb = createServerPocketBase()
    const adminOk = await ensurePocketBaseAdmin(pb)
    if (!adminOk) {
      return NextResponse.json({ error: "Server PocketBase tidak siap" }, { status: 500 })
    }

    let order: { user_id?: string }
    try {
      order = await pb.collection("orders").getOne(orderId, { fields: "id,user_id" })
    } catch {
      return NextResponse.json({ error: "Pesanan tidak ditemukan" }, { status: 404 })
    }

    if (String(order.user_id || "").trim() !== userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const result = await createStockReservations(pb, orderId, items)
    return NextResponse.json({ ok: true, expiresAt: result.expiresAt })
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal reservasi stok"
    console.error("stock/reserve:", err)
    return NextResponse.json({ error: message }, { status: 409 })
  }
}
