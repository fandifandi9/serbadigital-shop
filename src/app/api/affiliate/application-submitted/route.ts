import { NextResponse } from "next/server"
import PocketBase from "pocketbase"
import { createServerPocketBase, ensurePocketBaseAdmin, PB_URL_SERVER } from "@/lib/pocketbaseServer"

export const runtime = "nodejs"

const NOTIFICATION_TYPE = "affiliate"

function escapeFilterValue(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')
}

export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get("authorization") || ""
    const token = authHeader.replace(/^Bearer\s+/i, "").trim()
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const userPb = new PocketBase(PB_URL_SERVER)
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

    const body = (await req.json().catch(() => ({}))) as { en?: boolean; ensureOnly?: boolean }
    const en = Boolean(body.en)

    const adminPb = createServerPocketBase()
    if (!(await ensurePocketBaseAdmin(adminPb))) {
      return NextResponse.json({ error: "PocketBase admin tidak dikonfigurasi" }, { status: 500 })
    }

    const title = en ? "Affiliate application received" : "Pengajuan affiliate diterima"
    const message = en
      ? "Your application is waiting for admin review (usually 1–3 business days). You will get another notification when it is approved or declined."
      : "Pengajuan Anda sedang menunggu review admin (biasanya 1–3 hari kerja). Anda akan mendapat notifikasi lagi saat disetujui atau ditolak."

    const uid = escapeFilterValue(userId)
    const titleEsc = escapeFilterValue(title)
    const existing = await adminPb.collection("account_notifications").getFullList({
      filter: `user_id = "${uid}" && title = "${titleEsc}"`,
      sort: "-created",
    })

    if (existing.length > 0) {
      return NextResponse.json({ ok: true, created: false, reason: "already_exists" })
    }

    await adminPb.collection("account_notifications").create({
      user_id: userId,
      title,
      message,
      type: NOTIFICATION_TYPE,
      link: "/affiliate/apply",
      is_read: false,
    })

    return NextResponse.json({ ok: true, created: true })
  } catch (err) {
    console.error("AFFILIATE APPLICATION SUBMITTED NOTIFY:", err)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
