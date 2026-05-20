/**
 * Kunci gateway disimpan per provider di PocketBase:
 * - midtrans_server_key, midtrans_client_key
 * - doku_client_id (Client ID BRN-…), doku_secret_key (secret / SK-…)
 *
 * Legacy (fallback saat pasangan doku_* tidak lengkap di response):
 * - client_key → Client ID DOKU
 * - server_key → secret DOKU
 */

export type GatewaySettingsRecord = Record<string, unknown>

/** Sumber kunci yang dipakai `resolveDokuKeys` (untuk log / diagnosa). */
export type DokuKeySource = "doku" | "legacy" | "mixed" | "none"

export type ResolvedDokuKeys = {
  clientId: string
  secretKey: string
  source: DokuKeySource
}

export function resolveMidtransKeys(s: GatewaySettingsRecord): { serverKey: string; clientKey: string } {
  let serverKey = String(s.midtrans_server_key ?? "").trim()
  let clientKey = String(s.midtrans_client_key ?? "").trim()
  if (serverKey && clientKey) return { serverKey, clientKey }

  const prov = String(s.gateway_provider ?? "").toLowerCase()
  const legS = String(s.server_key ?? "").trim()
  const legC = String(s.client_key ?? "").trim()
  if (prov === "midtrans" && legS && legC) return { serverKey: legS, clientKey: legC }

  if (!serverKey && !clientKey && legS && legC) return { serverKey: legS, clientKey: legC }

  return { serverKey, clientKey }
}

/**
 * DOKU:
 * 1) Jika `doku_client_id` dan `doku_secret_key` keduanya terisi → dipakai sepasang (`source: doku`).
 * 2) Jika tidak, dan `gateway_provider === doku` → isi tiap slot dari field baru dulu, lalu legacy:
 *    clientId ← doku_client_id || client_key ; secretKey ← doku_secret_key || server_key.
 * 3) `source`: `doku` | `mixed` (sebagian dari doku_*) | `legacy` (keduanya dari legacy) | `none`.
 */
export function resolveDokuKeys(s: GatewaySettingsRecord): ResolvedDokuKeys {
  const dkCid = String(s.doku_client_id ?? "").trim()
  const dkSec = String(s.doku_secret_key ?? "").trim()

  if (dkCid && dkSec) {
    return { clientId: dkCid, secretKey: dkSec, source: "doku" }
  }

  const prov = String(s.gateway_provider ?? "").toLowerCase()
  const legS = String(s.server_key ?? "").trim()
  const legC = String(s.client_key ?? "").trim()

  if (prov !== "doku") {
    if (!dkCid && !dkSec) {
      return { clientId: "", secretKey: "", source: "none" }
    }
    return { clientId: dkCid, secretKey: dkSec, source: "mixed" }
  }

  const clientId = dkCid || legC
  const secretKey = dkSec || legS
  if (!clientId || !secretKey) {
    return { clientId, secretKey, source: "none" }
  }

  let source: DokuKeySource
  if (dkCid || dkSec) {
    source = "mixed"
  } else if (legC && legS) {
    source = "legacy"
  } else {
    source = "none"
  }
  return { clientId, secretKey, source }
}

/** Mirror kunci provider aktif ke kolom legacy (server_key / client_key). */
export function mirrorLegacyKeys(
  provider: string,
  midtrans: { serverKey: string; clientKey: string },
  doku: { secretKey: string; clientId: string }
): { server_key: string; client_key: string } {
  const p = provider.toLowerCase()
  /** Selaras `resolveDokuKeys` legacy: server_key = secret, client_key = Client ID. */
  if (p === "doku") return { server_key: doku.secretKey, client_key: doku.clientId }
  if (p === "midtrans") return { server_key: midtrans.serverKey, client_key: midtrans.clientKey }
  return { server_key: "", client_key: "" }
}
