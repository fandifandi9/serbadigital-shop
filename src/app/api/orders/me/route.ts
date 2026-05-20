import { NextResponse } from "next/server"
import PocketBase from "pocketbase"
import { PB_URL_SERVER } from "@/lib/pocketbaseServer"
import { escapePbFilterValue } from "@/lib/emailAuth"

export const runtime = "nodejs"

const PB_URL = process.env.NEXT_PUBLIC_POCKETBASE_URL || PB_URL_SERVER || "http://127.0.0.1:8090"

type OrderRow = {
  id: string
  user_id?: string
  order_number?: string
  created?: string
  status?: string
  total?: number
  payment_method?: string
  payment_mode?: string
  tracking_number?: string
  tracking_url?: string
  items?: unknown
  expand?: Record<string, unknown>
}

/**
 * Riwayat pesanan hanya untuk user yang sedang login.
 * Filter user_id diterapkan di query; hasil disaring lagi di server.
 */
export async function GET(req: Request) {
  const hdr = (req.headers.get("authorization") || "").trim()
  const token = hdr.replace(/^Bearer\s+/i, "").trim()
  if (!token) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const userPb = new PocketBase(PB_URL)
  userPb.authStore.save(token)

  try {
    await userPb.collection("users").authRefresh()
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const userId = String(userPb.authStore.model?.id || "").trim()
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const uid = escapePbFilterValue(userId)
  const filter = encodeURIComponent(`user_id = "${uid}"`)
  const fields = encodeURIComponent(
    "id,user_id,order_number,created,status,total,payment_method,payment_mode,tracking_number,tracking_url,items,expand.expedition"
  )

  try {
    const url =
      `${PB_URL}/api/collections/orders/records` +
      `?page=1&perPage=50&sort=-created&filter=${filter}&expand=expedition&fields=${fields}`

    const res = await fetch(url, {
      headers: {
        Authorization: hdr.toLowerCase().startsWith("bearer ") ? hdr : `Bearer ${token}`,
      },
      cache: "no-store",
    })

    if (res.status === 401 || res.status === 403) {
      return NextResponse.json({ error: "Forbidden" }, { status: res.status })
    }

    if (!res.ok) {
      const txt = await res.text().catch(() => "")
      return NextResponse.json(
        { error: txt.slice(0, 200) || `PocketBase error ${res.status}` },
        { status: res.status >= 400 ? res.status : 500 }
      )
    }

    const data = (await res.json()) as { items?: OrderRow[] }
    const items = (data.items ?? []).filter((row) => String(row.user_id || "").trim() === userId)

    return NextResponse.json({ ok: true, items })
  } catch {
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
