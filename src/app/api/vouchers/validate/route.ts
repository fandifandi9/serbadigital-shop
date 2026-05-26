import { NextResponse } from "next/server"
import { getAuthenticatedUserId } from "@/lib/apiSecurity"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"
import { checkRateLimit } from "@/lib/rateLimit"

export const runtime = "nodejs"

type VoucherRow = {
  id: string
  code?: string
  is_active?: boolean
  starts_at?: string
  ends_at?: string
  quota_total?: number
  quota_used?: number
  per_user_limit?: number
  min_subtotal?: number
  discount_type?: string
  discount_value?: number
  max_discount?: number
  benefit_scope?: string
  target_scope?: string
  target_product_ids?: string
}

export async function POST(req: Request) {
  try {
    const rl = checkRateLimit(req, "api:voucher-validate", 30, 60_000)
    if (!rl.ok) {
      return NextResponse.json({ error: "Terlalu banyak permintaan." }, { status: 429 })
    }

    const authHeader = req.headers.get("authorization")
    const userId = await getAuthenticatedUserId(authHeader)
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = (await req.json().catch(() => ({}))) as { code?: string }
    const code = String(body.code || "").trim().toUpperCase()
    if (!code) {
      return NextResponse.json({ error: "Kode voucher wajib diisi." }, { status: 400 })
    }

    const pb = createServerPocketBase()
    const ok = await ensurePocketBaseAdmin(pb)
    if (!ok) {
      return NextResponse.json({ error: "Server tidak dikonfigurasi" }, { status: 500 })
    }

    const rows = await pb.collection("vouchers").getFullList<VoucherRow>({
      filter: `code = "${code}" && is_active = true`,
      sort: "-created",
    })
    const v = rows?.[0]
    if (!v) {
      return NextResponse.json({ valid: false, reason: "Kode voucher tidak ditemukan / tidak aktif." })
    }

    const now = Date.now()

    const startsAt = v.starts_at ? new Date(v.starts_at).getTime() : 0
    if (Number.isFinite(startsAt) && startsAt > 0 && now < startsAt) {
      return NextResponse.json({ valid: false, reason: "Voucher belum berlaku." })
    }

    const endsAt = v.ends_at ? new Date(v.ends_at).getTime() : Number.POSITIVE_INFINITY
    if (Number.isFinite(endsAt) && now > endsAt) {
      return NextResponse.json({ valid: false, reason: "Voucher sudah berakhir." })
    }

    const quotaTotal = Math.max(0, Number(v.quota_total) || 0)
    const quotaUsed = Math.max(0, Number(v.quota_used) || 0)
    if (quotaTotal > 0 && quotaUsed >= quotaTotal) {
      return NextResponse.json({ valid: false, reason: "Kuota voucher sudah habis." })
    }

    const perUserLimit = Math.max(0, Number(v.per_user_limit) || 0)
    if (perUserLimit > 0) {
      try {
        const userOrders = await pb.collection("orders").getFullList<{ id: string; voucher_code?: string; voucher_codes?: string }>({
          filter: `user_id = "${userId}"`,
          fields: "id,voucher_code,voucher_codes",
        })

        let usageCount = 0
        for (const order of userOrders) {
          const codes = [
            String(order.voucher_code || ""),
            String(order.voucher_codes || ""),
          ].join(",")
          const codeList = codes.split(",").map((c) => c.trim().toUpperCase()).filter(Boolean)
          if (codeList.includes(code)) {
            usageCount++
          }
        }

        if (usageCount >= perUserLimit) {
          return NextResponse.json({
            valid: false,
            reason: `Batas penggunaan voucher per akun sudah tercapai (${perUserLimit}x).`,
          })
        }
      } catch (err) {
        console.warn("Gagal cek per-user voucher limit:", err)
      }
    }

    return NextResponse.json({
      valid: true,
      voucher: {
        id: v.id,
        code: v.code,
        per_user_limit: perUserLimit,
        quota_total: quotaTotal,
        quota_used: quotaUsed,
        quota_remaining: quotaTotal > 0 ? Math.max(0, quotaTotal - quotaUsed) : null,
      },
    })
  } catch (err) {
    console.error("VOUCHER VALIDATE API:", err)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
