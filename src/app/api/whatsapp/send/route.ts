import { NextResponse } from "next/server"
import { verifyAdminBearer } from "@/lib/adminApiAuth"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"
import { getWhatsAppConnectionState, isWhatsAppBridgeConfigured, sendWhatsAppText } from "@/lib/whatsappBridge"
import { expandProductLinksForWhatsApp } from "@/lib/productShareLinks"
import { resolveDiscussionWhatsAppPhone } from "@/lib/whatsappInbox"

export const runtime = "nodejs"

export async function POST(req: Request) {
  if (!(await verifyAdminBearer(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  if (!isWhatsAppBridgeConfigured()) {
    return NextResponse.json({ error: "WhatsApp bridge belum dikonfigurasi di server." }, { status: 503 })
  }

  const { state } = await getWhatsAppConnectionState()
  if (state !== "open") {
    return NextResponse.json(
      { error: "WhatsApp belum terhubung. Buka Admin → Diskusi dan scan QR dulu." },
      { status: 503 },
    )
  }

  const body = (await req.json().catch(() => ({}))) as {
    text?: string
    phone?: string
    discussionId?: string
  }

  const text = String(body.text || "").trim()
  if (!text) {
    return NextResponse.json({ error: "Pesan wajib diisi." }, { status: 400 })
  }

  let phone = String(body.phone || "").replace(/\D/g, "")

  if (!phone && body.discussionId) {
    const pb = createServerPocketBase()
    if (!(await ensurePocketBaseAdmin(pb))) {
      return NextResponse.json({ error: "PocketBase admin tidak dikonfigurasi" }, { status: 500 })
    }
    try {
      const row = await pb.collection("product_discussions").getOne(body.discussionId)
      phone = resolveDiscussionWhatsAppPhone(
        row as unknown as {
          guest_contact_value?: string
          guest_contact_method?: string
          user_id?: string
        },
      )
    } catch {
      return NextResponse.json({ error: "Thread diskusi tidak ditemukan" }, { status: 404 })
    }
  }

  if (!phone) {
    return NextResponse.json({ error: "Nomor WhatsApp pelanggan tidak ditemukan." }, { status: 400 })
  }

  try {
    await sendWhatsAppText(phone, expandProductLinksForWhatsApp(text))
    return NextResponse.json({ ok: true })
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal kirim WhatsApp"
    return NextResponse.json({ error: message }, { status: 502 })
  }
}
