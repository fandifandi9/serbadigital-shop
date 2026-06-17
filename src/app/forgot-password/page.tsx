"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Mail, ArrowLeft, CheckCircle2 } from "lucide-react"
import { normalizeEmailForAuth, suggestEmailTypoFix } from "@/lib/emailAuth"

const inputClass =
  "w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 transition placeholder:text-gray-400 focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-900/10"

export default function ForgotPasswordPage() {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState("")

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const normalized = normalizeEmailForAuth(email)
    if (!normalized) {
      setError("Email wajib diisi.")
      return
    }

    const typoFix = suggestEmailTypoFix(normalized)
    if (typoFix) {
      const ok = window.confirm(`Apakah maksud Anda ${typoFix}?`)
      if (ok) {
        setEmail(typoFix)
        return
      }
    }

    setLoading(true)
    setError("")

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: normalized }),
      })
      const data = (await res.json()) as { sent?: boolean; error?: string }
      if (!res.ok) {
        setError(data.error || "Gagal mengirim email reset. Coba lagi atau hubungi admin.")
        return
      }
      if (data.sent) {
        setSent(true)
      } else {
        setError(data.error || "Gagal mengirim email.")
      }
    } catch {
      setError("Terjadi kesalahan. Coba lagi nanti.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-5rem)] items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md rounded-2xl border border-gray-100 bg-white p-8 shadow-xl">
        {sent ? (
          <div className="text-center">
            <CheckCircle2 className="mx-auto mb-4 h-12 w-12 text-emerald-500" />
            <h1 className="text-xl font-bold text-gray-900">Cek Email Anda</h1>
            <p className="mt-2 text-sm text-gray-500">
              Jika email terdaftar, kami sudah mengirim link reset password ke{" "}
              <strong>{email}</strong>. Cek juga folder spam.
            </p>
            <p className="mt-4 text-xs text-gray-400">Link berlaku selama 1 jam.</p>
            <button
              onClick={() => router.push("/")}
              className="mt-6 w-full rounded-xl bg-gray-900 py-3 text-sm font-semibold text-white transition hover:bg-black"
            >
              Ke Beranda
            </button>
          </div>
        ) : (
          <>
            <button
              onClick={() => router.back()}
              className="mb-4 inline-flex items-center gap-1.5 text-sm text-gray-500 transition hover:text-gray-900"
            >
              <ArrowLeft size={16} /> Kembali
            </button>

            <div className="mb-6 text-center">
              <Mail className="mx-auto mb-3 h-10 w-10 text-gray-400" />
              <h1 className="text-2xl font-bold text-gray-900">Lupa Password?</h1>
              <p className="mt-1.5 text-sm text-gray-500">
                Masukkan email Anda dan kami akan kirim link reset password.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="fp-email" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Email
                </label>
                <input
                  id="fp-email"
                  type="email"
                  autoComplete="email"
                  placeholder="email@contoh.com"
                  className={inputClass}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              {error && <p className="text-sm text-red-600">{error}</p>}

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gray-900 py-3 text-sm font-semibold text-white transition hover:bg-black disabled:opacity-60"
              >
                {loading && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />}
                {loading ? "Mengirim..." : "Kirim Link Reset"}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  )
}
