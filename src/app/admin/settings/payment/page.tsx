"use client"

import { useEffect, useState } from "react"
import { pb } from "@/lib/pocketbase"
import { mirrorLegacyKeys, resolveDokuKeys, resolveMidtransKeys } from "@/lib/gatewaySettings"
import { parseBoolLoose } from "@/lib/parseBool"

export default function PaymentSettingsPage() {
  const [loading, setLoading] = useState(true)

  const [id, setId] = useState("")

  const [paymentMode, setPaymentMode] = useState("manual")

  const [bankName, setBankName] = useState("")
  const [accountNumber, setAccountNumber] = useState("")
  const [accountHolder, setAccountHolder] = useState("")

  /** Provider gateway yang dipakai checkout (dropdown). */
  const [gatewayProvider, setGatewayProvider] = useState("midtrans")

  const [midtransServerKey, setMidtransServerKey] = useState("")
  const [midtransClientKey, setMidtransClientKey] = useState("")
  const [dokuSecretKey, setDokuSecretKey] = useState("")
  const [dokuClientId, setDokuClientId] = useState("")

  const [isProduction, setIsProduction] = useState(false)

  const loadSettings = async () => {
    try {
      const res = await pb.collection("settings").getFullList()

      if (res.length > 0) {
        const s = res[0] as Record<string, unknown>

        setId(String(s.id || ""))
        setPaymentMode(String(s.payment_mode || "manual"))

        setBankName(String(s.bank_name || ""))
        setAccountNumber(String(s.account_number || ""))
        setAccountHolder(String(s.account_holder || ""))

        setGatewayProvider(String(s.gateway_provider || "midtrans"))

        const mt = resolveMidtransKeys(s)
        const dk = resolveDokuKeys(s)
        setMidtransServerKey(String(s.midtrans_server_key ?? "").trim() || mt.serverKey)
        setMidtransClientKey(String(s.midtrans_client_key ?? "").trim() || mt.clientKey)
        setDokuSecretKey(String(s.doku_secret_key ?? "").trim() || dk.secretKey)
        setDokuClientId(String(s.doku_client_id ?? "").trim() || dk.clientId)

        setIsProduction(parseBoolLoose(s.is_production))
      }
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadSettings()
  }, [])

  const handleSave = async () => {
    if (paymentMode === "manual") {
      if (!bankName || !accountNumber || !accountHolder) {
        alert("Data rekening wajib diisi")
        return
      }
    }

    if (paymentMode === "gateway") {
      const prov = gatewayProvider.toLowerCase()
      if (prov === "midtrans") {
        if (!midtransServerKey.trim() || !midtransClientKey.trim()) {
          alert("Isi Server Key dan Client Key Midtrans (kotak Midtrans), atau pilih provider lain.")
          return
        }
      }
      if (prov === "doku") {
        if (!dokuSecretKey.trim() || !dokuClientId.trim()) {
          alert("Isi Secret Key dan Client ID DOKU (kotak DOKU), atau pilih provider lain.")
          return
        }
      }
      if (prov === "xendit") {
        alert("Xendit belum terhubung. Pilih Midtrans atau DOKU.")
        return
      }
    }

    try {
      const legacy = mirrorLegacyKeys(
        gatewayProvider,
        { serverKey: midtransServerKey.trim(), clientKey: midtransClientKey.trim() },
        { secretKey: dokuSecretKey.trim(), clientId: dokuClientId.trim() }
      )

      const payload: Record<string, unknown> = {
        payment_mode: paymentMode,

        bank_name: bankName,
        account_number: accountNumber,
        account_holder: accountHolder,

        gateway_provider: gatewayProvider,

        midtrans_server_key: midtransServerKey.trim(),
        midtrans_client_key: midtransClientKey.trim(),
        doku_secret_key: dokuSecretKey.trim(),
        doku_client_id: dokuClientId.trim(),

        server_key: legacy.server_key,
        client_key: legacy.client_key,

        is_production: isProduction,
      }

      if (id) {
        await pb.collection("settings").update(id, payload)
      } else {
        const res = await pb.collection("settings").create(payload)
        setId(res.id)
      }

      alert("Pengaturan berhasil disimpan")
    } catch (err) {
      console.error(err)
      alert(
        "Gagal menyimpan. Jika pesan menyebut field tidak dikenal, tambahkan di PocketBase (settings): midtrans_server_key, midtrans_client_key, doku_secret_key, doku_client_id (tipe Text)."
      )
    }
  }

  if (loading) return <div className="p-10">Loading...</div>

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Pengaturan Pembayaran</h1>

      <div className="bg-white p-6 rounded-xl border space-y-4">
        <h2 className="font-semibold">Metode Pembayaran</h2>

        <div className="flex gap-4">
          <label className="flex items-center gap-2">
            <input type="radio" checked={paymentMode === "manual"} onChange={() => setPaymentMode("manual")} />
            Transfer Manual
          </label>

          <label className="flex items-center gap-2">
            <input type="radio" checked={paymentMode === "gateway"} onChange={() => setPaymentMode("gateway")} />
            Payment Gateway
          </label>
        </div>
      </div>

      {paymentMode === "manual" && (
        <div className="bg-white p-6 rounded-xl border space-y-4">
          <h2 className="font-semibold">Informasi Rekening</h2>

          <input
            placeholder="Nama Bank"
            value={bankName}
            onChange={(e) => setBankName(e.target.value)}
            className="w-full border p-3 rounded-lg"
          />

          <input
            placeholder="Nomor Rekening"
            value={accountNumber}
            onChange={(e) => setAccountNumber(e.target.value)}
            className="w-full border p-3 rounded-lg"
          />

          <input
            placeholder="Atas Nama"
            value={accountHolder}
            onChange={(e) => setAccountHolder(e.target.value)}
            className="w-full border p-3 rounded-lg"
          />
        </div>
      )}

      {paymentMode === "gateway" && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-xl border space-y-4">
            <h2 className="font-semibold">Gateway aktif untuk checkout</h2>
            <p className="text-sm text-gray-600">
              Kunci <b>Midtrans</b> dan <b>DOKU</b> disimpan terpisah. Ganti provider di bawah — sistem otomatis memakai kunci yang sesuai, tanpa menempel ulang key.
            </p>

            <label className="block text-sm font-medium text-gray-800">Provider dipakai saat ini</label>
            <select
              value={gatewayProvider}
              onChange={(e) => setGatewayProvider(e.target.value)}
              className="w-full border p-3 rounded-lg"
            >
              <option value="midtrans">Midtrans</option>
              <option value="doku">DOKU (Checkout)</option>
              <option value="xendit">Xendit</option>
            </select>

            {gatewayProvider === "xendit" ? (
              <p className="text-sm text-amber-800">
                Checkout belum terhubung ke Xendit. Pilih <b>Midtrans</b> atau <b>DOKU</b>.
              </p>
            ) : null}

            <div className="space-y-1">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={isProduction} onChange={() => setIsProduction(!isProduction)} />
                <span>
                  <span className="font-medium">Mode production (live)</span>
                </span>
              </label>
              <p className="pl-6 text-xs leading-relaxed text-gray-600">
                <b>Uji coba / sandbox DOKU &amp; Midtrans:</b> jangan centang. Harus memakai kunci dari{" "}
                <b>Dashboard sandbox</b> dan request ke <code className="text-[11px]">api-sandbox</code>. Jika centang
                tapi kunci sandbox → signature error. Simpan setelah ubah.
              </p>
            </div>
          </div>

          <div className="bg-white p-6 rounded-xl border space-y-4">
            <h2 className="font-semibold">Kunci Midtrans</h2>
            <p className="text-xs text-gray-600">Dashboard Midtrans → Settings → Access Keys</p>

            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-800">Server Key</label>
              <input
                type="password"
                autoComplete="off"
                placeholder="SB-Mid-server-…"
                value={midtransServerKey}
                onChange={(e) => setMidtransServerKey(e.target.value)}
                className="w-full border p-3 rounded-lg"
              />
            </div>

            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-800">Client Key</label>
              <input
                type="password"
                autoComplete="off"
                placeholder="SB-Mid-client-…"
                value={midtransClientKey}
                onChange={(e) => setMidtransClientKey(e.target.value)}
                className="w-full border p-3 rounded-lg"
              />
            </div>

            <div className="rounded-lg border border-amber-100 bg-amber-50/80 p-3 text-xs text-amber-950">
              <p className="font-semibold">Webhook Midtrans</p>
              <code className="mt-1 block break-all rounded bg-white px-2 py-1">
                https://DOMAIN-ANDA/api/payment/midtrans/notification
              </code>
            </div>
          </div>

          <div className="bg-white p-6 rounded-xl border space-y-4">
            <h2 className="font-semibold">Kunci DOKU</h2>
            <p className="text-xs text-gray-600">DOKU Back Office — Client ID & Secret Key (Checkout API)</p>

            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-800">Secret Key</label>
              <input
                type="password"
                autoComplete="off"
                placeholder="Secret Key…"
                value={dokuSecretKey}
                onChange={(e) => setDokuSecretKey(e.target.value)}
                className="w-full border p-3 rounded-lg"
              />
            </div>

            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-800">Client ID</label>
              <input
                type="password"
                autoComplete="off"
                placeholder="BRN-xxxx / MCH-xxxx…"
                value={dokuClientId}
                onChange={(e) => setDokuClientId(e.target.value)}
                className="w-full border p-3 rounded-lg"
              />
            </div>

            <div className="rounded-lg border border-sky-100 bg-sky-50/80 p-3 text-xs text-sky-950">
              <p className="font-semibold">Notifikasi DOKU</p>
              <code className="mt-1 block break-all rounded bg-white px-2 py-1">
                https://DOMAIN-ANDA/api/payment/doku/notification
              </code>
            </div>
          </div>
        </div>
      )}

      <button onClick={handleSave} className="bg-black text-white px-6 py-3 rounded-lg">
        Simpan Pengaturan
      </button>
    </div>
  )
}
