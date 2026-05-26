import { NextResponse } from "next/server"
import { getAuthenticatedUserId } from "@/lib/apiSecurity"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"
import { checkRateLimit } from "@/lib/rateLimit"

export const runtime = "nodejs"

export async function POST(req: Request) {
  try {
    const rl = checkRateLimit(req, "api:voucher-quota", 20, 60_000)
    if (!rl.ok) {
      return NextResponse.json({ error: "Terlalu banyak permintaan." }, { status: 429 })
    }

    const authHeader = req.headers.get("authorization")
    const userId = await getAuthenticatedUserId(authHeader)
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = (await req.json().catch(() => ({}))) as {
      voucher_ids?: string[]
      order_id?: string
    }

    const voucherIds = Array.isArray(body.voucher_ids) ? body.voucher_ids.filter(Boolean) : []
    const orderId = String(body.order_id || "").trim()

    if (voucherIds.length === 0) {
      return NextResponse.json({ ok: true, updated: 0 })
    }

    const pb = createServerPocketBase()
    const ok = await ensurePocketBaseAdmin(pb)
    if (!ok) {
      return NextResponse.json({ error: "Server tidak dikonfigurasi" }, { status: 500 })
    }

    if (orderId) {
      try {
        const order = await pb.collection("orders").getOne<{ user_id?: string }>(orderId, { fields: "user_id" })
        if (String(order.user_id || "").trim() !== userId) {
          return NextResponse.json({ error: "Akses ditolak" }, { status: 403 })
        }
      } catch {
        return NextResponse.json({ error: "Order tidak ditemukan" }, { status: 404 })
      }
    }

    const blocked: string[] = []
    let updated = 0
    for (const vid of voucherIds) {
      try {
        const voucher = await pb.collection("vouchers").getOne<{
          id: string; code?: string; quota_total?: number; quota_used?: number; per_user_limit?: number
        }>(vid)
        const code = String(voucher.code || "").trim().toUpperCase()

        const perUserLimit = Math.max(0, Number(voucher.per_user_limit) || 0)
        if (perUserLimit > 0 && code) {
          const userOrders = await pb.collection("orders").getFullList<{
            id: string; voucher_code?: string; voucher_codes?: string
          }>({
            filter: `user_id = "${userId}"`,
            fields: "id,voucher_code,voucher_codes",
          })
          let usageCount = 0
          for (const order of userOrders) {
            const allCodes = [String(order.voucher_code || ""), String(order.voucher_codes || "")]
              .join(",").split(",").map((c) => c.trim().toUpperCase()).filter(Boolean)
            if (allCodes.includes(code)) usageCount++
          }
          if (usageCount > perUserLimit) {
            blocked.push(code)
            continue
          }
        }

        const currentUsed = Math.max(0, Number(voucher.quota_used) || 0)
        await pb.collection("vouchers").update(vid, { quota_used: currentUsed + 1 })
        updated++
      } catch (err) {
        console.warn("Gagal increment quota voucher:", vid, err)
      }
    }

    return NextResponse.json({ ok: true, updated, blocked })
  } catch (err) {
    console.error("VOUCHER QUOTA INCREMENT API:", err)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
