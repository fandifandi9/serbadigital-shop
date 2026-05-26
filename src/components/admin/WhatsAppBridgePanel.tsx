"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { adminFetch } from "@/lib/adminFetch"
import { ExternalLink, RefreshCw, RotateCcw, Smartphone } from "lucide-react"
import { QRCodeSVG } from "qrcode.react"

type SetupStatus = {
  pocketbaseAdmin?: boolean
  bridgeConfigured?: boolean
  bridgeReachable?: boolean
  checks?: {
    pocketbaseAdminEmail?: boolean
    pocketbaseAdminPassword?: boolean
    whatsappBridgeUrl?: boolean
    whatsappBridgeApiKey?: boolean
  }
}

type SessionResponse = {
  configured?: boolean
  state?: string
  message?: string
  error?: string
  setup?: SetupStatus
  qr?: { base64?: string; code?: string; pairingCode?: string } | null
}

const MANAGER_URL = "http://127.0.0.1:8080/manager"
const POLL_CONNECTED_MS = 30_000
const POLL_DISCONNECTED_MS = 15_000

export default function WhatsAppBridgePanel({ compactWhenConnected = false }: { compactWhenConnected?: boolean }) {
  const [loading, setLoading] = useState(true)
  const [reconnecting, setReconnecting] = useState(false)
  const [data, setData] = useState<SessionResponse | null>(null)
  const [expanded, setExpanded] = useState(false)
  const didSetup = useRef(false)
  const prevState = useRef<string>("unknown")
  const autoReconnectDone = useRef(false)

  const load = useCallback(async (action?: string) => {
    setLoading(true)
    try {
      const qs = action ? `?action=${action}` : ""
      const res = await adminFetch(`/api/whatsapp/session${qs}`)
      const json = (await res.json().catch(() => ({}))) as SessionResponse
      setData(json)
      return json
    } catch {
      const fallback: SessionResponse = { configured: false, state: "unknown", message: "Tidak dapat menghubungi server." }
      setData(fallback)
      return fallback
    } finally {
      setLoading(false)
    }
  }, [])

  const reconnect = useCallback(async () => {
    setReconnecting(true)
    try {
      await load("reconnect")
    } finally {
      setReconnecting(false)
    }
  }, [load])

  useEffect(() => {
    if (!didSetup.current) {
      didSetup.current = true
      void load("setup")
    } else {
      void load()
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const connected = String(data?.state || "unknown") === "open"
  const curState = String(data?.state || "unknown")
  const bridgeReady = Boolean(data?.configured && data?.setup?.bridgeReachable)

  useEffect(() => {
    const wasOpen = prevState.current === "open"
    prevState.current = curState

    if (wasOpen && !connected && bridgeReady && !autoReconnectDone.current) {
      autoReconnectDone.current = true
      void reconnect()
    }
    if (connected) {
      autoReconnectDone.current = false
    }
  }, [curState, connected, bridgeReady, reconnect])

  useEffect(() => {
    const ms = connected ? POLL_CONNECTED_MS : POLL_DISCONNECTED_MS
    const t = window.setInterval(() => void load(), ms)
    return () => window.clearInterval(t)
  }, [load, connected])

  const setup = data?.setup
  const bridgeUp = setup?.bridgeReachable
  const qr = data?.qr
  const hasQrVisual = Boolean(qr?.base64 || qr?.code)
  const showQrBlock = !connected && data?.configured && bridgeUp && (hasQrVisual || qr?.pairingCode)

  if (compactWhenConnected && connected && !expanded) {
    return (
      <div className="flex shrink-0 items-center justify-between border-b border-emerald-200 bg-emerald-50/90 px-3 py-1.5">
        <span className="text-[11px] font-medium text-emerald-800">WhatsApp terhubung — pesan masuk ke Diskusi</span>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold text-emerald-900 hover:bg-emerald-100 disabled:opacity-60"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>
    )
  }

  return (
    <section className="mb-4 rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50 to-white p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <Smartphone className="h-5 w-5" />
          </span>
          <div className="max-w-2xl">
            <h2 className="text-sm font-bold text-slate-900">WhatsApp Bridge (scan QR)</h2>
            <p className="mt-1 text-xs text-slate-600">
              Agar inbox WA masuk ke dashboard: jalankan Evolution API di WSL, lalu scan QR di bawah (sama seperti
              WhatsApp Web).
            </p>

            <p className="mt-2 text-xs font-medium text-slate-800">
              Status:{" "}
              <span className={connected ? "text-emerald-700" : "text-rose-700"}>
                {connected
                  ? "Terhubung — pesan WA masuk ke daftar Diskusi"
                  : !data?.configured
                    ? "Env bridge belum lengkap"
                    : !bridgeUp
                      ? "Bridge belum jalan (Docker)"
                      : hasQrVisual
                        ? "Scan QR di bawah"
                        : "Menunggu QR dari Evolution API"}
              </span>
            </p>

            {data?.message ? <p className="mt-1 text-[11px] text-amber-800">{data.message}</p> : null}
            {data?.error ? <p className="mt-1 text-[11px] text-rose-700">{data.error}</p> : null}

            {!connected ? (
              <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50/80 p-3 text-[11px] text-amber-950">
                <p className="font-bold">Langkah di WSL Ubuntu:</p>
                <ol className="mt-2 list-decimal space-y-1.5 pl-4">
                  <li>
                    Salin env terbaru:{" "}
                    <code className="rounded bg-white px-1">cp evolution.env.example .env</code> (merge jika .env sudah
                    ada — pastikan <code className="rounded bg-white px-1">CONFIG_SESSION_PHONE_VERSION=</code> kosong).
                  </li>
                  <li>
                    Di folder project:
                    <pre className="mt-1 overflow-x-auto rounded bg-white p-2 text-[10px] text-slate-800">
                      {`docker compose -f docker-compose.whatsapp.yml pull
docker compose -f docker-compose.whatsapp.yml up -d`}
                    </pre>
                  </li>
                  <li>
                    File <code className="rounded bg-white px-1">.env.local</code> berisi{" "}
                    <code className="rounded bg-white px-1">WHATSAPP_BRIDGE_URL</code>,{" "}
                    <code className="rounded bg-white px-1">WHATSAPP_BRIDGE_API_KEY</code>,{" "}
                    <code className="rounded bg-white px-1">WHATSAPP_INSTANCE_NAME=serbadigital</code>.
                  </li>
                  <li>
                    Restart <code className="rounded bg-white px-1">npm run dev</code>, lalu klik Refresh.
                  </li>
                  <li>
                    Jika QR masih kosong, buka{" "}
                    <a href={MANAGER_URL} target="_blank" rel="noreferrer" className="font-semibold underline">
                      Evolution Manager
                    </a>{" "}
                    → instance <strong>serbadigital</strong> → Generate.
                  </li>
                </ol>
                <p className="mt-2 text-[10px] text-amber-900/90">
                  Nomor tombol WA di web toko tetap di{" "}
                  <a href="/admin/settings" className="font-semibold underline">
                    Pengaturan → Profil toko → WhatsApp
                  </a>{" "}
                  (terpisah dari scan QR).
                </p>
              </div>
            ) : null}

            {!connected && bridgeUp && data?.configured && !hasQrVisual && !qr?.pairingCode ? (
              <p className="mt-2 text-[11px] text-slate-600">
                QR belum muncul — klik <strong>Reconnect</strong> untuk generate QR baru, atau cek log:{" "}
                <code className="rounded bg-slate-100 px-1">docker logs serbadigital-evolution-api --tail 30</code>
              </p>
            ) : null}
          </div>
        </div>
        <div className="flex shrink-0 flex-col gap-1.5 sm:flex-row">
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading || reconnecting}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading && !reconnecting ? "animate-spin" : ""}`} />
            Refresh
          </button>
          {!connected && bridgeUp ? (
            <button
              type="button"
              onClick={() => void reconnect()}
              disabled={reconnecting || loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-60"
            >
              <RotateCcw className={`h-3.5 w-3.5 ${reconnecting ? "animate-spin" : ""}`} />
              {reconnecting ? "Memulai ulang..." : "Reconnect"}
            </button>
          ) : null}
        </div>
      </div>

      {showQrBlock ? (
        <div className="mt-4 flex flex-col items-center gap-2 sm:flex-row sm:items-start">
          {qr?.base64 ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={qr.base64}
              alt="QR WhatsApp"
              className="h-52 w-52 rounded-lg border border-slate-200 bg-white p-2"
            />
          ) : qr?.code ? (
            <div className="rounded-lg border border-slate-200 bg-white p-3">
              <QRCodeSVG value={qr.code} size={208} level="M" marginSize={1} />
            </div>
          ) : null}
          <div className="text-xs text-slate-600">
            <p className="font-semibold text-slate-800">Scan dengan WhatsApp nomor toko</p>
            <ol className="mt-2 list-decimal space-y-1 pl-4">
              <li>Buka WhatsApp di HP nomor bisnis</li>
              <li>⋮ → Perangkat tertaut → Tautkan perangkat</li>
              <li>Scan QR ini</li>
            </ol>
            {qr?.pairingCode ? (
              <p className="mt-2">
                Kode pairing: <strong>{qr.pairingCode}</strong>
              </p>
            ) : null}
            <a
              href={MANAGER_URL}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 underline"
            >
              Buka Evolution Manager
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      ) : null}
    </section>
  )
}
