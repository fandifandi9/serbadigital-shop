import { NextResponse } from "next/server"
import { resolveMidtransKeys } from "@/lib/gatewaySettings"
import { midtransCreateSnapToken } from "@/lib/midtrans"
import { createServerPocketBase, ensurePocketBaseAdmin, PB_URL_SERVER } from "@/lib/pocketbaseServer"
import { getAuthenticatedUserId } from "@/lib/apiSecurity"
import { checkRateLimit } from "@/lib/rateLimit"
import { isOrderGatewayCheckout } from "@/lib/orderPaymentGateway"
import { resolveOrderPayableAmount } from "@/lib/orderFinancials"
import { parseBoolLoose } from "@/lib/parseBool"
import { explainMidtransSnapFailure } from "@/lib/midtransUserMessages"

export const runtime = "nodejs"

/** Hindari GET acak (prefetch / ekstensi) terlihat sebagai error 500 — route ini hanya POST. */
export async function GET() {
  return NextResponse.json(
    { error: "Gunakan POST dengan JSON body { \"orderId\": \"...\" } dan header Authorization Bearer (token login)." },
    { status: 405, headers: { Allow: "POST, OPTIONS" } }
  )
}

export async function POST(req: Request) {
  try {
    const rl = checkRateLimit(req, "api:midtrans-snap", 30, 60_000)
    if (!rl.ok) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 })
    }

    const authHeader = req.headers.get("authorization")
    const userId = await getAuthenticatedUserId(authHeader)
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = (await req.json().catch(() => ({}))) as { orderId?: string }
    const orderId = String(body.orderId || "").trim()
    if (!orderId) {
      return NextResponse.json({ error: "orderId wajib" }, { status: 400 })
    }

    const pb = createServerPocketBase()
    const hasAdmin = await ensurePocketBaseAdmin(pb)
    if (!hasAdmin) {
      return NextResponse.json(
        {
          error:
            "Server tidak bisa membaca pesanan/pengaturan di PocketBase. Set POCKETBASE_ADMIN_EMAIL dan POCKETBASE_ADMIN_PASSWORD di file .env (root project, sama kredensial superuser PocketBase), lalu restart npm run dev. Jika env sudah ada, periksa password superuser benar.",
        },
        { status: 500 }
      )
    }

    const order = await pb.collection("orders").getOne(orderId)
    if (String(order.user_id || "") !== userId) {
      return NextResponse.json({ error: "Akses ditolak" }, { status: 403 })
    }

    if (!isOrderGatewayCheckout(order)) {
      return NextResponse.json({ error: "Pesanan ini bukan mode gateway" }, { status: 400 })
    }

    const status = String(order.payment_status || "").toLowerCase()
    if (status === "paid") {
      return NextResponse.json({ error: "Pesanan sudah dibayar" }, { status: 400 })
    }

    let settings: Record<string, unknown>
    try {
      settings = await pb.collection("settings").getFirstListItem("id != ''")
    } catch {
      return NextResponse.json({ error: "Pengaturan toko tidak ditemukan" }, { status: 500 })
    }

    if (String(settings.payment_mode || "") !== "gateway") {
      return NextResponse.json({ error: "Toko tidak dalam mode gateway" }, { status: 400 })
    }

    if (String(settings.gateway_provider || "").toLowerCase() !== "midtrans") {
      return NextResponse.json(
        { error: "Provider gateway harus Midtrans (sesuai pengaturan admin)." },
        { status: 400 }
      )
    }

    const { serverKey, clientKey } = resolveMidtransKeys(settings)
    const isProduction = parseBoolLoose(settings.is_production)

    if (!serverKey || !clientKey) {
      return NextResponse.json({ error: "Kunci Midtrans belum diisi (kolom Midtrans di pengaturan gateway)." }, { status: 400 })
    }

    const gross = resolveOrderPayableAmount(order as { total?: unknown; grand_total?: unknown })
    if (gross < 1) {
      return NextResponse.json({ error: "Total pesanan tidak valid" }, { status: 400 })
    }

    const snapBody = {
      transaction_details: {
        order_id: order.id,
        gross_amount: gross,
      },
      customer_details: {
        first_name: String(order.name || "Customer").slice(0, 50),
        email: String(order.email || "").slice(0, 80),
        phone: String(order.phone || "")
          .replace(/\D/g, "")
          .slice(0, 20) || "08123456789",
      },
      item_details: [
        {
          id: order.id,
          price: gross,
          quantity: 1,
          name: `Pesanan ${String(order.order_number || order.id).slice(0, 40)}`,
        },
      ],
    }

    const token = await midtransCreateSnapToken(isProduction, serverKey, snapBody)

    return NextResponse.json({
      token,
      clientKey,
      isProduction,
      snapJsUrl: isProduction
        ? "https://app.midtrans.com/snap/snap.js"
        : "https://app.sandbox.midtrans.com/snap/snap.js",
      /** Untuk konfigurasi Payment Notification URL di dashboard Midtrans */
      notificationHintUrl: `${new URL(req.url).origin}/api/payment/midtrans/notification`,
      pocketbaseUrl: PB_URL_SERVER,
    })
  } catch (err) {
    console.error("MIDTRANS SNAP TOKEN ERROR:", err)
    const message = err instanceof Error ? err.message : "Gagal membuat pembayaran"
    return NextResponse.json({ error: explainMidtransSnapFailure(message) }, { status: 500 })
  }
}
