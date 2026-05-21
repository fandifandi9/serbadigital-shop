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
      return NextResponse.json({ error: "Server PocketBase tidak siap" }, { status: 500 })
    }

    const order = await pb.collection("orders").getOne<{ user_id?: string; role?: string }>(orderId, {
      fields: "id,user_id",
    })
    const isOwner = String(order.user_id || "").trim() === userId
    if (!isOwner) {
      try {
        await pb.collection("users").authRefresh()
      } catch {
        /* ignore */
      }
      const role = String(pb.authStore.record?.role || "").toLowerCase()
      if (role !== "admin") {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 })
      }
    }

    const released = await releaseStockReservationsForOrder(pb, orderId, "released")
    return NextResponse.json({ ok: true, released })
  } catch (err) {
    console.error("stock/release:", err)
    return NextResponse.json({ error: "Gagal melepas reservasi" }, { status: 500 })
  }
}
