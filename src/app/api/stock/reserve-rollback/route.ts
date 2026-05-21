import { NextResponse } from "next/server"
import { getAuthenticatedUserId } from "@/lib/apiSecurity"
import { releaseStockReservationsForOrder } from "@/lib/stockReservation"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"

export const runtime = "nodejs"

export async function POST(req: Request) {
  const userId = await getAuthenticatedUserId(req.headers.get("authorization"))
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const body = (await req.json()) as { orderId?: string }
    const orderId = String(body.orderId || "").trim()
    if (!orderId) {
      return NextResponse.json({ error: "orderId wajib" }, { status: 400 })
    }

    const pb = createServerPocketBase()
    const adminOk = await ensurePocketBaseAdmin(pb)
    if (!adminOk) {
      return NextResponse.json({ error: "Server tidak siap" }, { status: 500 })
    }

    const order = await pb.collection("orders").getOne<{ user_id?: string }>(orderId, {
      fields: "id,user_id,status",
    })
    if (String(order.user_id || "").trim() !== userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    await releaseStockReservationsForOrder(pb, orderId, "released")
    try {
      await pb.collection("orders").update(orderId, {
        status: "cancelled",
        payment_status: "cancelled",
      } as Record<string, unknown>)
    } catch {
      /* ignore */
    }

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error("stock/reserve-rollback:", err)
    return NextResponse.json({ error: "Rollback gagal" }, { status: 500 })
  }
}
