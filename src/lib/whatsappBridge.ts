/**
 * Klien HTTP ke layanan bridge WhatsApp (Evolution API v2 atau kompatibel).
 * Admin scan QR di layanan tersebut; Next.js hanya memanggil REST API.
 */

import { whatsappWebhookPublicUrl } from "@/lib/whatsappWebhookUrl"

function bridgeBaseUrl(): string {
  return (process.env.WHATSAPP_BRIDGE_URL || "").trim().replace(/\/$/, "")
}

function bridgeApiKey(): string {
  return (process.env.WHATSAPP_BRIDGE_API_KEY || "").trim()
}

export function whatsappInstanceName(): string {
  return (process.env.WHATSAPP_INSTANCE_NAME || "serbadigital").trim() || "serbadigital"
}

export function isWhatsAppBridgeConfigured(): boolean {
  return Boolean(bridgeBaseUrl() && bridgeApiKey())
}

async function bridgeFetch(path: string, init?: RequestInit) {
  const base = bridgeBaseUrl()
  const key = bridgeApiKey()
  if (!base || !key) {
    throw new Error("WhatsApp bridge belum dikonfigurasi (WHATSAPP_BRIDGE_URL / WHATSAPP_BRIDGE_API_KEY)")
  }
  const url = `${base}${path.startsWith("/") ? path : `/${path}`}`
  const res = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      apikey: key,
      ...(init?.headers || {}),
    },
    cache: "no-store",
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) {
    const msg =
      typeof json === "object" && json && "message" in json
        ? String((json as { message?: unknown }).message || "")
        : typeof json === "object" && json && "error" in json
          ? String((json as { error?: unknown }).error || "")
          : `Bridge error ${res.status}`
    throw new Error(msg || `Bridge error ${res.status}`)
  }
  return json
}

export type WhatsAppConnectionState = "open" | "close" | "connecting" | "unknown"

export async function getWhatsAppConnectionState(): Promise<{
  state: WhatsAppConnectionState
  configured: boolean
}> {
  if (!isWhatsAppBridgeConfigured()) {
    return { state: "unknown", configured: false }
  }
  const instance = whatsappInstanceName()
  try {
    const data = (await bridgeFetch(`/instance/connectionState/${encodeURIComponent(instance)}`)) as {
      instance?: { state?: string }
      state?: string
    }
    const raw = String(data.instance?.state || data.state || "").toLowerCase()
    if (raw === "open") return { state: "open", configured: true }
    if (raw === "connecting") return { state: "connecting", configured: true }
    if (raw === "close" || raw === "closed") return { state: "close", configured: true }
    return { state: "unknown", configured: true }
  } catch {
    return { state: "close", configured: true }
  }
}

function normalizeQrBase64(raw?: string): string | undefined {
  if (!raw) return undefined
  return raw.startsWith("data:") ? raw : `data:image/png;base64,${raw}`
}

function parseConnectPayload(data: Record<string, unknown>) {
  const nested = data.qrcode as { base64?: string } | undefined
  const base64 = normalizeQrBase64(
    (data.base64 as string | undefined) || nested?.base64 || (data.qr as string | undefined),
  )
  const code = typeof data.code === "string" && data.code.trim() ? data.code.trim() : undefined
  const pairingCode =
    typeof data.pairingCode === "string" && data.pairingCode.trim() ? data.pairingCode.trim() : undefined
  const count = typeof data.count === "number" ? data.count : undefined
  return { base64, code, pairingCode, count }
}

export async function restartWhatsAppInstance(): Promise<void> {
  const instance = whatsappInstanceName()
  try {
    await bridgeFetch(`/instance/restart/${encodeURIComponent(instance)}`, { method: "PUT" })
  } catch {
    /* instance mungkin belum siap */
  }
}

export async function fetchWhatsAppQrCode(): Promise<{
  base64?: string
  code?: string
  pairingCode?: string
  count?: number
}> {
  const instance = whatsappInstanceName()
  try {
    const data = (await bridgeFetch(`/instance/connect/${encodeURIComponent(instance)}`)) as Record<string, unknown>
    const parsed = parseConnectPayload(data)
    if (parsed.base64 || parsed.code || parsed.pairingCode) return parsed
    return { count: 0 }
  } catch {
    return { count: 0 }
  }
}

export async function ensureWhatsAppInstance(): Promise<void> {
  const instance = whatsappInstanceName()
  try {
    await bridgeFetch("/instance/create", {
      method: "POST",
      body: JSON.stringify({
        instanceName: instance,
        integration: "WHATSAPP-BAILEYS",
        qrcode: true,
      }),
    })
  } catch {
    /* instance mungkin sudah ada */
  }
  await ensureWhatsAppWebhook()
}

export async function ensureWhatsAppWebhook(): Promise<void> {
  const webhookUrl = whatsappWebhookPublicUrl()
  if (!webhookUrl) return

  const instance = whatsappInstanceName()
  try {
    await bridgeFetch(`/webhook/set/${encodeURIComponent(instance)}`, {
      method: "POST",
      body: JSON.stringify({
        webhook: {
          enabled: true,
          url: webhookUrl,
          webhookByEvents: false,
          webhookBase64: false,
          events: ["MESSAGES_UPSERT", "CONNECTION_UPDATE"],
        },
      }),
    })
  } catch {
    /* bridge belum siap */
  }
}

export async function sendWhatsAppText(number: string, text: string): Promise<void> {
  const instance = whatsappInstanceName()
  const digits = number.replace(/\D/g, "")
  if (!digits) throw new Error("Nomor WhatsApp tidak valid")
  await bridgeFetch(`/message/sendText/${encodeURIComponent(instance)}`, {
    method: "POST",
    body: JSON.stringify({ number: digits, text }),
  })
}

export function normalizeJidToPhone(jid: string): string {
  const before = String(jid || "").split("@")[0] || ""
  const digits = before.replace(/\D/g, "")
  if (digits.startsWith("0")) return `62${digits.slice(1)}`
  return digits
}
