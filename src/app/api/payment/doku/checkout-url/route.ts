import { NextResponse } from "next/server"
import { resolveDokuKeys } from "@/lib/gatewaySettings"
import {
  DOKU_CHECKOUT_TARGET,
  dokuBuildCheckoutSignature,
  dokuCheckoutApiUrl,
  dokuUtcTimestamp,
  normalizeDokuSecretKey,
} from "@/lib/doku"
import { createServerPocketBase, ensurePocketBaseAdmin, PB_URL_SERVER } from "@/lib/pocketbaseServer"
import { getAuthenticatedUserId } from "@/lib/apiSecurity"
import { checkRateLimit } from "@/lib/rateLimit"
import { isOrderGatewayCheckout } from "@/lib/orderPaymentGateway"
import { resolveOrderPayableAmount } from "@/lib/orderFinancials"
import { randomUUID } from "crypto"
import { parseBoolLoose } from "@/lib/parseBool"

function parseDokuUpstreamError(status: number, raw: Record<string, unknown>): string {
  const errBlock = raw.error
  if (Array.isArray(errBlock)) return errBlock.join("; ")
  if (errBlock && typeof errBlock === "object") {
    const msg = (errBlock as { message?: unknown }).message
    if (Array.isArray(msg)) return msg.filter(Boolean).join("; ")
    if (typeof msg === "string" && msg.trim()) return msg.trim()
  }
  const top = raw.message
  if (Array.isArray(top)) return top.filter(Boolean).join("; ")
  if (typeof top === "string" && top.trim()) return top.trim()
  return `DOKU HTTP ${status}`
}

/** DOKU sukses: `response.payment.url` — toleransi jika struktur JSON sedikit beda. */
function extractDokuPaymentUrl(root: Record<string, unknown>): string | null {
  const resp = root.response
  if (resp && typeof resp === "object" && !Array.isArray(resp)) {
    const pay = (resp as { payment?: { url?: unknown } }).payment
    const u = pay?.url
    if (typeof u === "string" && /^https?:\/\//i.test(u.trim())) return u.trim()
  }
  const flat = JSON.stringify(root)
  const m = flat.match(/https?:\/\/(?:sandbox\.)?doku\.com[^"]*checkout[^"]*/i)
  if (m) return m[0]
  return null
}

export const runtime = "nodejs"

function publicOrigin(req: Request): string {
  const env = process.env.NEXT_PUBLIC_APP_URL?.trim()
  if (env) return env.replace(/\/$/, "")
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || "localhost:3000"
  const proto = req.headers.get("x-forwarded-proto") || (host.startsWith("localhost") ? "http" : "https")
  return `${proto}://${host}`
}

/** Log aman: jangan mencetak secret utuh. */
function maskCredential(v: string, head = 8, tail = 4): string {
  const s = String(v || "").trim()
  if (!s) return "(empty)"
  if (s.length <= head + tail + 1) return `${s.slice(0, 2)}…(${s.length}ch)`
  return `${s.slice(0, head)}…${s.slice(-tail)}`
}

function shouldLogDokuCheckoutDebug(): boolean {
  if (process.env.DOKU_CHECKOUT_DEBUG === "0") return false
  if (process.env.DOKU_CHECKOUT_DEBUG === "1") return true
  return process.env.NODE_ENV !== "production"
}

function formatPhoneDoku(phone: string): string {
  const d = String(phone || "").replace(/\D/g, "")
  if (!d) return "6281234567890"
  if (d.startsWith("62")) return d.slice(0, 16)
  if (d.startsWith("0")) return `62${d.slice(1)}`.slice(0, 16)
  if (d.startsWith("8")) return `62${d}`.slice(0, 16)
  return d.slice(0, 16)
}

export async function POST(req: Request) {
  try {
    const rl = checkRateLimit(req, "api:doku-checkout", 30, 60_000)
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
            "Server tidak bisa membaca pesanan/pengaturan di PocketBase. Set POCKETBASE_ADMIN_EMAIL dan POCKETBASE_ADMIN_PASSWORD di file .env (root project, kredensial superuser PocketBase), lalu restart npm run dev.",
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

    const payStatus = String(order.payment_status || "").toLowerCase()
    if (payStatus === "paid") {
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

    if (String(settings.gateway_provider || "").toLowerCase() !== "doku") {
      return NextResponse.json({ error: "Provider gateway harus DOKU (sesuai pengaturan admin)." }, { status: 400 })
    }

    const dkKeys = resolveDokuKeys(settings)
    const clientId = dkKeys.clientId.trim()
    const secretKey = dkKeys.secretKey
    console.log("[DOKU ACTIVE KEYS]", {
      clientId,
      secretPreview: secretKey ? normalizeDokuSecretKey(secretKey).slice(0, 6) : "",
      source: dkKeys.source,
      secretLooksLikeActiveSk: /^SK-/i.test(normalizeDokuSecretKey(secretKey)),
    })
    const isProduction = parseBoolLoose(settings.is_production)

    if (!clientId || !secretKey) {
      return NextResponse.json(
        { error: "Kunci DOKU belum diisi (kolom DOKU di pengaturan gateway)." },
        { status: 400 }
      )
    }

    const gross = resolveOrderPayableAmount(order as { total?: unknown; grand_total?: unknown })
    if (gross < 1) {
      return NextResponse.json({ error: "Total pesanan tidak valid (isi total atau grand_total di pesanan)" }, { status: 400 })
    }

    const origin = publicOrigin(req)
    const invoiceNumber = String(order.id).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64)
    if (!invoiceNumber) {
      return NextResponse.json({ error: "ID pesanan tidak valid untuk invoice DOKU" }, { status: 400 })
    }

    const notificationUrl = `${origin}/api/payment/doku/notification`
    const payloadObj = {
      order: {
        amount: gross,
        invoice_number: invoiceNumber,
        currency: "IDR",
        callback_url: `${origin}/orders/${order.id}?gateway=doku`,
      },
      payment: {
        payment_due_date: 60,
      },
      customer: {
        name: String(order.name || "Customer").slice(0, 80),
        email: String(order.email || "customer@example.com").slice(0, 128),
        phone: formatPhoneDoku(String(order.phone || "")),
      },
      additional_info: {
        override_notification_url: notificationUrl,
      },
    }

    const bodyString = JSON.stringify(payloadObj)
    const requestId = randomUUID()
    const requestTimestamp = dokuUtcTimestamp()
    const built = dokuBuildCheckoutSignature({
      clientId,
      requestId,
      requestTimestamp,
      requestTarget: DOKU_CHECKOUT_TARGET,
      bodyString,
      secretKey,
    })
    const signature = built.signatureHeader

    const apiUrl = dokuCheckoutApiUrl(isProduction)
    const requestHeaders = {
      "Content-Type": "application/json",
      "Client-Id": clientId,
      "Request-Id": requestId,
      "Request-Timestamp": requestTimestamp,
      Signature: signature,
    } as const

    if (shouldLogDokuCheckoutDebug()) {
      console.info("[DOKU checkout-url signing]", {
        endpoint: apiUrl,
        requestTarget: DOKU_CHECKOUT_TARGET,
        mode: isProduction ? "production" : "sandbox",
        rawBody: bodyString,
        digest: built.digestBase64,
        stringToSign: built.stringToSign,
        stringToSignHasCRLF: built.stringToSign.includes("\r"),
        signatureFinal: built.signatureHeader,
        requestHeadersFinal: {
          "Content-Type": requestHeaders["Content-Type"],
          "Client-Id": clientId,
          "Request-Id": requestHeaders["Request-Id"],
          "Request-Timestamp": requestHeaders["Request-Timestamp"],
          Signature: built.signatureHeader,
        },
        secretKeyMasked: maskCredential(normalizeDokuSecretKey(secretKey)),
        secretLooksLikeActiveSk: /^SK-/i.test(normalizeDokuSecretKey(secretKey)),
      })
    }

    const upstream = await fetch(apiUrl, {
      method: "POST",
      headers: { ...requestHeaders },
      body: bodyString,
    })

    const rawText = await upstream.text()
    let upstreamJson: Record<string, unknown> = {}
    try {
      upstreamJson = JSON.parse(rawText) as Record<string, unknown>
    } catch {
      console.error("DOKU CHECKOUT: non-JSON body", upstream.status, rawText.slice(0, 500))
    }

    if (shouldLogDokuCheckoutDebug()) {
      console.info("[DOKU checkout-url] response", {
        status: upstream.status,
        statusText: upstream.statusText,
        bodyPreview: rawText.length > 4000 ? `${rawText.slice(0, 4000)}…` : rawText,
        parsedKeys:
          upstreamJson && typeof upstreamJson === "object" && !Array.isArray(upstreamJson)
            ? Object.keys(upstreamJson)
            : [],
      })
    }

    if (!upstream.ok) {
      const msg = parseDokuUpstreamError(upstream.status, upstreamJson)
      console.error("DOKU CHECKOUT ERROR:", upstream.status, msg, upstreamJson)
      return NextResponse.json(
        {
          error: msg,
          ...(process.env.NODE_ENV !== "production" ? { debugStatus: upstream.status, debugBody: upstreamJson } : {}),
        },
        { status: 502 }
      )
    }

    const paymentUrl = extractDokuPaymentUrl(upstreamJson)
    if (!paymentUrl) {
      console.error("DOKU CHECKOUT: tidak ada payment.url", upstreamJson)
      return NextResponse.json({ error: "DOKU tidak mengembalikan URL pembayaran" }, { status: 502 })
    }

    return NextResponse.json({
      paymentUrl,
      notificationHintUrl: `${new URL(req.url).origin}/api/payment/doku/notification`,
      pocketbaseUrl: PB_URL_SERVER,
    })
  } catch (err) {
    console.error("DOKU CHECKOUT URL ERROR:", err)
    const message = err instanceof Error ? err.message : "Gagal membuat pembayaran DOKU"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
