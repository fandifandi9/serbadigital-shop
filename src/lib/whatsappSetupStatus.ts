import { isWhatsAppBridgeConfigured } from "@/lib/whatsappBridge"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"

export type WhatsAppSetupStatus = {
  pocketbaseAdmin: boolean
  bridgeConfigured: boolean
  bridgeReachable: boolean
  checks: {
    pocketbaseAdminEmail: boolean
    pocketbaseAdminPassword: boolean
    whatsappBridgeUrl: boolean
    whatsappBridgeApiKey: boolean
  }
}

export async function getWhatsAppSetupStatus(): Promise<WhatsAppSetupStatus> {
  const checks = {
    pocketbaseAdminEmail: Boolean(process.env.POCKETBASE_ADMIN_EMAIL?.trim()),
    pocketbaseAdminPassword: Boolean(process.env.POCKETBASE_ADMIN_PASSWORD?.trim()),
    whatsappBridgeUrl: Boolean(process.env.WHATSAPP_BRIDGE_URL?.trim()),
    whatsappBridgeApiKey: Boolean(process.env.WHATSAPP_BRIDGE_API_KEY?.trim()),
  }

  let pocketbaseAdmin = false
  if (checks.pocketbaseAdminEmail && checks.pocketbaseAdminPassword) {
    const pb = createServerPocketBase()
    pocketbaseAdmin = await ensurePocketBaseAdmin(pb)
  }

  const bridgeConfigured = isWhatsAppBridgeConfigured()
  let bridgeReachable = false
  if (bridgeConfigured) {
    const base = process.env.WHATSAPP_BRIDGE_URL!.trim().replace(/\/$/, "")
    try {
      const res = await fetch(`${base}/`, { cache: "no-store", signal: AbortSignal.timeout(4000) })
      bridgeReachable = res.ok || res.status < 500
    } catch {
      bridgeReachable = false
    }
  }

  return {
    pocketbaseAdmin,
    bridgeConfigured,
    bridgeReachable,
    checks,
  }
}
