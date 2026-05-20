import { NextResponse } from "next/server"
import { resolveDokuKeys } from "@/lib/gatewaySettings"
import { dokuVerifyNotificationSignature } from "@/lib/doku"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"
import { isOrderGatewayCheckout } from "@/lib/orderPaymentGateway"
import { tryRecordAffiliateCommissionsForOrder } from "@/lib/affiliateCommissions"
import { resolveOrderPayableAmount } from "@/lib/orderFinancials"

export const runtime = "nodejs"

export async function GET() {
  return NextResponse.json({ ok: true, path: "/api/payment/doku/notification" })
}

export async function POST(req: Request) {
  try {
    const rawBody = await req.text()
    const clientId = req.headers.get("client-id") || req.headers.get("Client-Id") || ""
    const requestId = req.headers.get("request-id") || req.headers.get("Request-Id") || ""
    const requestTimestamp = req.headers.get("request-timestamp") || req.headers.get("Request-Timestamp") || ""
    const signatureHeader =
      req.headers.get("signature") || req.headers.get("Signature") || ""

    if (!clientId || !requestId || !requestTimestamp || !signatureHeader) {
      return NextResponse.json({ error: "Header DOKU tidak lengkap" }, { status: 400 })
    }

    const url = new URL(req.url)
    const requestTargetPath = url.pathname

    const pb = createServerPocketBase()
    const hasAdmin = await ensurePocketBaseAdmin(pb)
    if (!hasAdmin) {
      console.error("DOKU NOTIFICATION: admin PocketBase tidak terkonfigurasi")
      return NextResponse.json({ error: "Server misconfigured" }, { status: 500 })
    }

    const settings = await pb.collection("settings").getFirstListItem("id != ''")
    const dk = resolveDokuKeys(settings as Record<string, unknown>)
    const expectedClientId = dk.clientId
    const secretKey = dk.secretKey

    if (!secretKey || !expectedClientId) {
      return NextResponse.json({ error: "Kunci DOKU tidak ada di pengaturan" }, { status: 500 })
    }

    if (expectedClientId !== clientId.trim()) {
      console.warn("DOKU NOTIFICATION: client id mismatch")
      return NextResponse.json({ error: "Invalid client" }, { status: 403 })
    }

    const ok = dokuVerifyNotificationSignature({
      clientId: clientId.trim(),
      requestId: requestId.trim(),
      requestTimestamp: requestTimestamp.trim(),
      requestTargetPath,
      rawBody,
      signatureHeader: signatureHeader.trim(),
      secretKey,
    })

    if (!ok) {
      console.warn("DOKU NOTIFICATION: signature invalid")
      return NextResponse.json({ error: "Invalid signature" }, { status: 403 })
    }

    let parsed: Record<string, unknown>
    try {
      parsed = JSON.parse(rawBody) as Record<string, unknown>
    } catch {
      return NextResponse.json({ error: "Body bukan JSON" }, { status: 400 })
    }

    const orderBlock = parsed.order as Record<string, unknown> | undefined
    const txBlock = parsed.transaction as Record<string, unknown> | undefined

    const invoiceNumber = String(orderBlock?.invoice_number || "").trim()
    const txStatus = String(txBlock?.status || "").toUpperCase()
    const amountRaw = orderBlock?.amount
    const amount = typeof amountRaw === "number" ? amountRaw : Number.parseFloat(String(amountRaw ?? "0"))

    if (!invoiceNumber) {
      return NextResponse.json({ error: "invoice_number tidak ada" }, { status: 400 })
    }

    let order: { id: string; total?: number; payment_status?: string; payment_method?: string; payment_mode?: string }
    try {
      order = await pb.collection("orders").getOne(invoiceNumber)
    } catch {
      return NextResponse.json({ error: "Order tidak ditemukan" }, { status: 404 })
    }

    if (!isOrderGatewayCheckout(order)) {
      return NextResponse.json({ success: true, skipped: true })
    }

    const expectedTotal = resolveOrderPayableAmount(order as { total?: unknown; grand_total?: unknown })
    if (expectedTotal > 0 && Math.round(amount) !== expectedTotal) {
      console.warn("DOKU NOTIFICATION: amount mismatch", { invoiceNumber, expectedTotal, amount })
      return NextResponse.json({ error: "Amount mismatch" }, { status: 400 })
    }

    if (txStatus === "SUCCESS") {
      const tx = txBlock && typeof txBlock === "object" ? (txBlock as Record<string, unknown>) : {}
      const extRef =
        [tx.original_request_id, tx.id, tx.reference_id, tx.transaction_id].find(
          (v) => typeof v === "string" && String(v).trim()
        ) || ""
      const basePatch: Record<string, unknown> = {
        payment_status: "paid",
        payment_verified: true,
      }
      const refStr = String(extRef).trim()
      if (refStr) {
        try {
          await pb.collection("orders").update(order.id, { ...basePatch, payment_external_ref: refStr })
        } catch {
          await pb.collection("orders").update(order.id, basePatch)
        }
      } else {
        await pb.collection("orders").update(order.id, basePatch)
      }
      try {
        await tryRecordAffiliateCommissionsForOrder(pb, order.id, "doku")
      } catch (affErr) {
        console.error("AFFILIATE COMMISSION (doku):", affErr)
      }
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error("DOKU NOTIFICATION ERROR:", err)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
