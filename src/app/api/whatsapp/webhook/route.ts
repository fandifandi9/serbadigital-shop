import { NextResponse } from "next/server"
import { extractTextFromWhatsAppMessage, persistInboundWhatsAppMessage } from "@/lib/whatsappInbox"

export const runtime = "nodejs"

function webhookAuthorized(req: Request): boolean {
  const secret = (process.env.WHATSAPP_WEBHOOK_SECRET || "").trim()
  if (!secret) return true
  const hdr = req.headers.get("x-webhook-secret") || req.headers.get("authorization") || ""
  const q = new URL(req.url).searchParams.get("secret") || ""
  return hdr === secret || hdr === `Bearer ${secret}` || q === secret
}

type WebhookPayload = {
  event?: string
  data?: unknown
}

function isInboundMessageEvent(event: string): boolean {
  const e = event.toLowerCase()
  return e.includes("messages.upsert") || e.includes("messages_upsert") || e === "message"
}

function shouldSkipJid(jid: string): boolean {
  const j = jid.toLowerCase()
  return j.endsWith("@g.us") || j.includes("broadcast") || j.endsWith("@newsletter")
}

function normalizeWebhookMessages(data: unknown): Array<{
  remoteJid: string
  fromMe: boolean
  text: string
  pushName?: string
}> {
  const rows = Array.isArray(data) ? data : data && typeof data === "object" ? [data] : []
  const out: Array<{ remoteJid: string; fromMe: boolean; text: string; pushName?: string }> = []

  for (const row of rows) {
    if (!row || typeof row !== "object") continue
    const item = row as Record<string, unknown>
    const key = (item.key as { remoteJid?: string; fromMe?: boolean } | undefined) || {}
    const message = item.message as Record<string, unknown> | undefined
    const remoteJid = String(key.remoteJid || item.remoteJid || "")
    if (!remoteJid || shouldSkipJid(remoteJid)) continue

    const text = extractTextFromWhatsAppMessage(message)
    if (!text.trim()) continue

    out.push({
      remoteJid,
      fromMe: Boolean(key.fromMe ?? item.fromMe),
      text,
      pushName: String(item.pushName || item.pushname || ""),
    })
  }

  return out
}

export async function POST(req: Request) {
  if (!webhookAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const body = (await req.json().catch(() => ({}))) as WebhookPayload
    const event = String(body.event || "")
    if (!isInboundMessageEvent(event)) {
      return NextResponse.json({ ok: true, ignored: true, event })
    }

    const messages = normalizeWebhookMessages(body.data)
    if (!messages.length) {
      return NextResponse.json({ ok: true, ignored: true, reason: "no_messages" })
    }

    const results = []
    for (const msg of messages) {
      const result = await persistInboundWhatsAppMessage(msg)
      results.push(result)
    }

    return NextResponse.json({ ok: true, results })
  } catch (err) {
    console.error("WHATSAPP WEBHOOK:", err)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

export async function GET() {
  return NextResponse.json({ ok: true, service: "whatsapp-webhook" })
}
