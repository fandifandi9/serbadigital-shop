"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useApp } from "@/context/AppContext"
import { pocketBaseAuthorizationHeader } from "@/lib/pocketbase"
import type { B2bApplication, B2bProfile } from "@/lib/b2b"

const inputClass =
  "w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-900/10"

export default function B2bApplyPage() {
  const { storefrontUser: user, ready, setShowLogin, lang } = useApp()
  const en = lang === "EN"
  const router = useRouter()

  const [loading, setLoading] = useState(false)
  const [state, setState] = useState<"form" | "pending" | "approved" | "rejected">("form")
  const [conflictMsg, setConflictMsg] = useState("")
  const [setupMsg, setSetupMsg] = useState("")

  const [company_name, setCompanyName] = useState("")
  const [phone, setPhone] = useState("")
  const [city, setCity] = useState("")
  const [address, setAddress] = useState("")
  const [business_type, setBusinessType] = useState("")
  const [npwp, setNpwp] = useState("")
  const [ktp_number, setKtpNumber] = useState("")

  useEffect(() => {
    if (!ready) return
    if (!user?.id) {
      setShowLogin(true)
      return
    }

    const check = async () => {
      const auth = pocketBaseAuthorizationHeader()
      if (!auth) return

      const [partnerRes, statusRes] = await Promise.all([
        fetch("/api/b2b/partner-check", { headers: { Authorization: auth } }),
        fetch("/api/b2b/status", { headers: { Authorization: auth } }),
      ])

      if (partnerRes.ok) {
        const data = (await partnerRes.json()) as { conflict?: string }
        if (data.conflict === "affiliate") {
          setConflictMsg(
            en
              ? "This account is already an Affiliate. B2B registration is not available."
              : "Akun ini sudah terdaftar sebagai Affiliate. Pendaftaran B2B tidak tersedia.",
          )
          return
        }
      }

      if (statusRes.ok) {
        const data = (await statusRes.json()) as {
          collectionsReady?: boolean
          profile?: B2bProfile | null
          pending?: B2bApplication | null
          lastApplication?: B2bApplication | null
        }

        if (data.collectionsReady === false) {
          setSetupMsg(
            en
              ? "B2B is not configured yet. Ask admin to run «Setup B2B collections» at /admin/b2b."
              : "B2B belum disetup. Minta admin menjalankan «Setup koleksi B2B» di /admin/b2b.",
          )
          return
        }

        if (data.profile?.status === "active") {
          setState("approved")
          router.replace("/b2b/catalog")
          return
        }

        if (data.pending) {
          setState("pending")
          router.replace("/b2b/pending")
          return
        }

        if (data.lastApplication?.status === "rejected") setState("rejected")
      }
    }

    void check()
  }, [ready, user?.id, router, setShowLogin, en])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user?.id || conflictMsg) return

    if (!company_name.trim() || !phone.trim()) {
      alert(en ? "Company name and phone are required." : "Nama perusahaan dan telepon wajib diisi.")
      return
    }

    const auth = pocketBaseAuthorizationHeader()
    if (!auth) {
      setShowLogin(true)
      return
    }

    setLoading(true)
    try {
      const res = await fetch("/api/b2b/apply", {
        method: "POST",
        headers: {
          Authorization: auth,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          company_name,
          phone,
          city,
          address,
          business_type,
          npwp,
          ktp_number,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        alert(data.error || (en ? "Failed to submit" : "Gagal mengirim"))
        return
      }
      router.push("/b2b/pending")
    } finally {
      setLoading(false)
    }
  }

  if (!ready || !user) {
    return (
      <div className="py-16 text-center text-sm text-gray-500">
        {en ? "Please sign in to apply." : "Silakan masuk untuk mengajukan."}
      </div>
    )
  }

  if (conflictMsg) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <p className="text-sm text-red-600">{conflictMsg}</p>
        <Link href="/affiliate" className="mt-6 inline-block text-sm font-semibold text-gray-900 underline">
          {en ? "Go to Affiliate" : "Ke halaman Affiliate"}
        </Link>
      </div>
    )
  }

  if (setupMsg) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <p className="text-sm text-amber-800">{setupMsg}</p>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-10">
      <Link href="/b2b" className="text-sm text-gray-500 hover:text-gray-900">
        ← {en ? "Back" : "Kembali"}
      </Link>
      <h1 className="mt-4 text-2xl font-bold text-gray-900">
        {en ? "B2B partner application" : "Pengajuan Mitra B2B"}
      </h1>
      <p className="mt-2 text-sm text-gray-600">
        {en
          ? "NPWP and KTP ID are optional — you can submit without them. Admin will set your tier after approval."
          : "NPWP dan nomor KTP opsional — boleh kirim tanpa mengisi. Admin menetapkan tier setelah disetujui."}
      </p>

      {state === "rejected" && (
        <p className="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {en ? "Previous application was rejected. You may submit again." : "Pengajuan sebelumnya ditolak. Anda boleh mengajukan lagi."}
        </p>
      )}

      <form onSubmit={submit} className="mt-8 space-y-4">
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase text-gray-500">
            {en ? "Company / store name" : "Nama perusahaan / toko"} *
          </label>
          <input className={inputClass} value={company_name} onChange={(e) => setCompanyName(e.target.value)} required />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase text-gray-500">WhatsApp / Telepon *</label>
          <input className={inputClass} value={phone} onChange={(e) => setPhone(e.target.value)} required />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase text-gray-500">{en ? "City" : "Kota"}</label>
          <input className={inputClass} value={city} onChange={(e) => setCity(e.target.value)} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase text-gray-500">{en ? "Address" : "Alamat"}</label>
          <textarea className={inputClass} rows={2} value={address} onChange={(e) => setAddress(e.target.value)} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase text-gray-500">
            {en ? "Business type" : "Jenis usaha"}
          </label>
          <input
            className={inputClass}
            placeholder={en ? "e.g. camera shop, online store" : "mis. toko kamera, online shop"}
            value={business_type}
            onChange={(e) => setBusinessType(e.target.value)}
          />
        </div>
        <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50/80 p-4">
          <p className="mb-3 text-xs font-semibold text-gray-500">
            {en ? "Optional documents" : "Dokumen opsional"}
          </p>
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs text-gray-500">NPWP</label>
              <input className={inputClass} value={npwp} onChange={(e) => setNpwp(e.target.value)} placeholder={en ? "Optional" : "Opsional"} />
            </div>
            <div>
              <label className="mb-1 block text-xs text-gray-500">
                {en ? "KTP ID number" : "Nomor KTP"}
              </label>
              <input className={inputClass} value={ktp_number} onChange={(e) => setKtpNumber(e.target.value)} placeholder={en ? "Optional" : "Opsional"} />
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-gray-900 py-3 text-sm font-semibold text-white disabled:opacity-60"
        >
          {loading ? (en ? "Submitting…" : "Mengirim…") : en ? "Submit application" : "Kirim pengajuan"}
        </button>
      </form>
    </div>
  )
}
