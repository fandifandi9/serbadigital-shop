import { NextResponse } from "next/server"
import { verifyAdminBearer } from "@/lib/adminApiAuth"
import {
  ensureWhatsAppInstance,
  restartWhatsAppInstance,
  fetchWhatsAppQrCode,
  getWhatsAppConnectionState,
  isWhatsAppBridgeConfigured,
} from "@/lib/whatsappBridge"
import { getWhatsAppSetupStatus } from "@/lib/whatsappSetupStatus"

export const runtime = "nodejs"

export async function GET(req: Request) {
  if (!(await verifyAdminBearer(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const url = new URL(req.url)
  const action = url.searchParams.get("action")

  const setup = await getWhatsAppSetupStatus()
  const configured = isWhatsAppBridgeConfigured()

  if (!configured) {
    return NextResponse.json({
      configured: false,
      state: "unknown",
      setup,
      message:
        "Tambahkan WHATSAPP_BRIDGE_URL dan WHATSAPP_BRIDGE_API_KEY di .env.local lalu restart npm run dev.",
    })
  }

  if (!setup.bridgeReachable) {
    return NextResponse.json({
      configured: true,
      state: "close",
      setup,
      error:
        "Bridge tidak berjalan. Jalankan: docker compose -f docker-compose.whatsapp.yml up -d (Docker Engine di WSL).",
    })
  }

  try {
    if (action === "reconnect") {
      await ensureWhatsAppInstance()
      await restartWhatsAppInstance()
      const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
      await wait(5000)
      for (let i = 0; i < 3; i++) {
        const { state: s } = await getWhatsAppConnectionState()
        if (s === "open") {
          return NextResponse.json({ configured: true, state: "open", qr: null, setup })
        }
        const fetched = await fetchWhatsAppQrCode()
        const qr = fetched.base64 || fetched.code || fetched.pairingCode ? fetched : null
        if (qr) {
          return NextResponse.json({ configured: true, state: s, qr, setup })
        }
        if (i < 2) await wait(3000)
      }
      return NextResponse.json({
        configured: true,
        state: "close",
        qr: null,
        setup,
        message: "Reconnect selesai tapi QR belum muncul. Tunggu beberapa detik lalu klik Refresh, atau buka http://127.0.0.1:8080/manager → Generate QR.",
      })
    }

    if (action === "setup") {
      await ensureWhatsAppInstance()
    }

    const { state } = await getWhatsAppConnectionState()
    let qr: { base64?: string; code?: string; pairingCode?: string } | null = null
    let message: string | undefined
    if (state !== "open") {
      const fetched = await fetchWhatsAppQrCode()
      qr = fetched.base64 || fetched.code || fetched.pairingCode ? fetched : null
      if (!qr && fetched.count === 0) {
        message =
          "QR belum muncul. Klik Reconnect untuk generate QR baru, atau buka http://127.0.0.1:8080/manager → Generate QR."
      }
    }
    return NextResponse.json({ configured: true, state, qr, setup, message })
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal menghubungkan bridge"
    return NextResponse.json({ configured: true, state: "close", setup, error: message }, { status: 500 })
  }
}
