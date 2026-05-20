import { NextResponse } from "next/server"

export const runtime = "nodejs"

const PB_URL = process.env.NEXT_PUBLIC_POCKETBASE_URL || "http://127.0.0.1:8090"
const CHAT_COLLECTION = "product_discussions"

/**
 * Riwayat diskusi pemilik akun yang sedang login.
 * Mem-forward Authorization ke PocketBase: siapa bisa baca apa 100% diatur oleh
 * Collection API Rules untuk `product_discussions` (wajib: user non-admin hanya
 * bisa list/view record dengan user_id = id mereka sendiri).
 */
export async function GET(req: Request) {
  const hdr = (req.headers.get("authorization") || "").trim()
  const token = hdr.replace(/^Bearer\s+/i, "").trim()
  if (!token) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const url = `${PB_URL}/api/collections/${encodeURIComponent(CHAT_COLLECTION)}/records?sort=-updated,-created&perPage=120`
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

    const data = (await res.json()) as { items?: unknown[] }
    return NextResponse.json({ ok: true, items: data.items ?? [] })
  } catch {
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
