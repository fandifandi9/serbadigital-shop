import { NextResponse } from "next/server"
import { resolveMidtransKeys } from "@/lib/gatewaySettings"
import { midtransVerifyNotificationSignature } from "@/lib/midtrans"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"
import { tryRecordAffiliateCommissionsForOrder } from "@/lib/affiliateCommissions"
import { resolveOrderPayableAmount } from "@/lib/orderFinancials"

export const runtime = "nodejs"

/** Midtrans / uptime checker boleh memanggil GET untuk verifikasi URL. */
export async function GET() {
  return NextResponse.json({ ok: true, path: "/api/payment/midtrans/notification" })
}

type MidtransNotifBody = {
  order_id?: string
  status_code?: string
  gross_amount?: string
  transaction_status?: string
  signature_key?: string
  transaction_id?: string
  fraud_status?: string
}

function normalizeBody(raw: unknown): MidtransNotifBody {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    return raw as MidtransNotifBody
  }
  return {}
}

export async function POST(req: Request) {
  try {
    const contentType = req.headers.get("content-type") || ""
    let payload: MidtransNotifBody = {}

    if (contentType.includes("application/json")) {
      payload = normalizeBody(await req.json().catch(() => ({})))
    } else if (contentType.includes("application/x-www-form-urlencoded")) {
      const text = await req.text()
      const params = new URLSearchParams(text)
      payload = {
        order_id: params.get("order_id") || undefined,
        status_code: params.get("status_code") || undefined,
        gross_amount: params.get("gross_amount") || undefined,
        transaction_status: params.get("transaction_status") || undefined,
        signature_key: params.get("signature_key") || undefined,
        transaction_id: params.get("transaction_id") || undefined,
        fraud_status: params.get("fraud_status") || undefined,
      }
    } else {
      payload = normalizeBody(await req.json().catch(() => ({})))
    }

    const orderId = String(payload.order_id || "").trim()
    const statusCode = String(payload.status_code ?? "").trim()
    const grossAmount = String(payload.gross_amount ?? "").trim()
    const signatureKey = String(payload.signature_key || "").trim()
    const transactionStatus = String(payload.transaction_status || "").toLowerCase()

    if (!orderId || !statusCode || grossAmount === "" || !signatureKey) {
      return NextResponse.json({ error: "Payload tidak lengkap" }, { status: 400 })
    }

    const pb = createServerPocketBase()
    const hasAdmin = await ensurePocketBaseAdmin(pb)
    if (!hasAdmin) {
      console.error("MIDTRANS NOTIFICATION: admin PocketBase tidak terkonfigurasi")
      return NextResponse.json({ error: "Server misconfigured" }, { status: 500 })
    }

    const settings = await pb.collection("settings").getFirstListItem("id != ''")
    const serverKey = resolveMidtransKeys(settings as Record<string, unknown>).serverKey
    if (!serverKey) {
      return NextResponse.json({ error: "Server key tidak ada" }, { status: 500 })
    }

    const okSig = midtransVerifyNotificationSignature({
      orderId,
      statusCode,
      grossAmount,
      serverKey,
      signatureKey,
    })
    if (!okSig) {
      console.warn("MIDTRANS NOTIFICATION: signature mismatch", { orderId })
      return NextResponse.json({ error: "Invalid signature" }, { status: 403 })
    }

    let order: { id: string; total?: number; payment_status?: string }
    try {
      order = await pb.collection("orders").getOne(orderId)
    } catch {
      return NextResponse.json({ error: "Order tidak ditemukan" }, { status: 404 })
    }

    const expectedTotal = resolveOrderPayableAmount(order as { total?: unknown; grand_total?: unknown })
    const notifiedGross = Math.round(Number.parseFloat(grossAmount))
    if (expectedTotal > 0 && notifiedGross !== expectedTotal) {
      console.warn("MIDTRANS NOTIFICATION: gross mismatch", { orderId, expectedTotal, notifiedGross })
      return NextResponse.json({ error: "Amount mismatch" }, { status: 400 })
    }

    const fraud = String(payload.fraud_status || "").toLowerCase()
    const markPaid =
      transactionStatus === "settlement" ||
      (transactionStatus === "capture" && fraud === "accept")

    if (markPaid) {
      const txId = String(payload.transaction_id || "").trim()
      const basePatch: Record<string, unknown> = {
        payment_status: "paid",
        payment_verified: true,
      }
      if (txId) {
        try {
          await pb.collection("orders").update(order.id, { ...basePatch, payment_external_ref: txId })
        } catch {
          await pb.collection("orders").update(order.id, basePatch)
        }
      } else {
        await pb.collection("orders").update(order.id, basePatch)
      }
      try {
        await tryRecordAffiliateCommissionsForOrder(pb, order.id, "midtrans")
      } catch (affErr) {
        console.error("AFFILIATE COMMISSION (midtrans):", affErr)
      }
    } else if (
      transactionStatus === "pending" ||
      transactionStatus === "challenge" ||
      (transactionStatus === "capture" && fraud === "challenge")
    ) {
      await pb.collection("orders").update(order.id, {
        payment_status: "pending",
      } as Record<string, unknown>)
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error("MIDTRANS NOTIFICATION ERROR:", err)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
