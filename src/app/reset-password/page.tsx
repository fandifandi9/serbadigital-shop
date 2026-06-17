"use client"

import { Suspense, useEffect, useState } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { CheckCircle2, XCircle, Eye, EyeOff, Loader2 } from "lucide-react"

const inputClass =
  "w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 transition placeholder:text-gray-400 focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-900/10"

function errorTitle(code?: string): string {
  if (code === "expired") return "Link Kadaluarsa"
  if (code === "invalid_token") return "Link Tidak Valid"
  if (code === "no_token") return "Tidak Ada Permintaan Reset"
  return "Link Tidak Valid"
}

function ResetPasswordContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const token = (searchParams.get("token") || "").trim()
  const uid = (searchParams.get("uid") || "").trim()

  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showPw, setShowPw] = useState(false)
  const [loading, setLoading] = useState(false)
  const [status, setStatus] = useState<"loading" | "form" | "success" | "error">("loading")
  const [errorMsg, setErrorMsg] = useState("")
  const [errorCode, setErrorCode] = useState("")

  useEffect(() => {
    if (!token || !uid) {
      setStatus("error")
      setErrorCode("missing_params")
      setErrorMsg("Link reset password tidak lengkap (token atau uid hilang).")
      return
    }

    const validate = async () => {
      try {
        const res = await fetch("/api/auth/reset-password/validate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token, uid }),
        })
        const data = await res.json()

        if (data.valid) {
          setStatus("form")
          return
        }

        setStatus("error")
        setErrorCode(data.code || "invalid_token")
        setErrorMsg(data.error || "Link reset password tidak valid atau sudah kadaluarsa.")
      } catch {
        setStatus("error")
        setErrorCode("server")
        setErrorMsg("Terjadi kesalahan. Coba lagi nanti.")
      }
    }

    validate()
  }, [token, uid])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (password.length < 8) {
      setErrorMsg("Password minimal 8 karakter.")
      return
    }
    if (password !== confirmPassword) {
      setErrorMsg("Password tidak sama.")
      return
    }

    setLoading(true)
    setErrorMsg("")

    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, uid, password, passwordConfirm: confirmPassword }),
      })
      const data = await res.json()

      if (data.success) {
        setStatus("success")
      } else {
        setErrorCode(data.code || "invalid_token")
        setErrorMsg(data.error || "Gagal reset password.")
        if (["expired", "invalid_token", "no_token", "not_found"].includes(data.code)) {
          setStatus("error")
        }
      }
    } catch {
      setErrorMsg("Terjadi kesalahan. Coba lagi nanti.")
    } finally {
      setLoading(false)
    }
  }

  if (status === "loading") {
    return (
      <div className="flex min-h-[calc(100vh-5rem)] items-center justify-center bg-gray-50 px-4">
        <div className="w-full max-w-md rounded-2xl border border-gray-100 bg-white p-8 text-center shadow-xl">
          <Loader2 className="mx-auto mb-4 h-12 w-12 animate-spin text-gray-400" />
          <h1 className="text-xl font-bold text-gray-900">Memeriksa link...</h1>
          <p className="mt-2 text-sm text-gray-500">Mohon tunggu sebentar.</p>
        </div>
      </div>
    )
  }

  if (!token || !uid) {
    return (
      <div className="flex min-h-[calc(100vh-5rem)] items-center justify-center bg-gray-50 px-4">
        <div className="w-full max-w-md rounded-2xl border border-gray-100 bg-white p-8 text-center shadow-xl">
          <XCircle className="mx-auto mb-4 h-12 w-12 text-red-500" />
          <h1 className="text-xl font-bold text-gray-900">Link Tidak Valid</h1>
          <p className="mt-2 text-sm text-gray-500">{errorMsg}</p>
          <button
            onClick={() => router.push("/")}
            className="mt-6 w-full rounded-xl bg-gray-900 py-3 text-sm font-semibold text-white transition hover:bg-black"
          >
            Ke Beranda
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-[calc(100vh-5rem)] items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md rounded-2xl border border-gray-100 bg-white p-8 shadow-xl">
        {status === "success" ? (
          <div className="text-center">
            <CheckCircle2 className="mx-auto mb-4 h-12 w-12 text-emerald-500" />
            <h1 className="text-xl font-bold text-gray-900">Password Berhasil Direset</h1>
            <p className="mt-2 text-sm text-gray-500">
              Password baru Anda sudah aktif. Silakan login dengan password baru.
            </p>
            <button
              onClick={() => router.push("/")}
              className="mt-6 w-full rounded-xl bg-gray-900 py-3 text-sm font-semibold text-white transition hover:bg-black"
            >
              Login Sekarang
            </button>
          </div>
        ) : status === "error" ? (
          <div className="text-center">
            <XCircle className="mx-auto mb-4 h-12 w-12 text-red-500" />
            <h1 className="text-xl font-bold text-gray-900">{errorTitle(errorCode)}</h1>
            <p className="mt-2 text-sm text-gray-500">{errorMsg}</p>
            <button
              onClick={() => router.push("/forgot-password")}
              className="mt-4 w-full rounded-xl border border-gray-200 py-3 text-sm font-semibold text-gray-900 transition hover:bg-gray-50"
            >
              Minta Link Baru
            </button>
            <button
              onClick={() => router.push("/")}
              className="mt-3 w-full rounded-xl bg-gray-900 py-3 text-sm font-semibold text-white transition hover:bg-black"
            >
              Ke Beranda
            </button>
          </div>
        ) : (
          <>
            <h1 className="mb-2 text-center text-2xl font-bold text-gray-900">Reset Password</h1>
            <p className="mb-6 text-center text-sm text-gray-500">Masukkan password baru Anda.</p>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="new-pw" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Password Baru
                </label>
                <div className="relative">
                  <input
                    id="new-pw"
                    type={showPw ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Min. 8 karakter"
                    className={`${inputClass} pr-12`}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-gray-500 hover:bg-gray-100"
                  >
                    {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="confirm-pw" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Konfirmasi Password
                </label>
                <input
                  id="confirm-pw"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Ulangi password"
                  className={inputClass}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>

              {errorMsg && status === "form" && (
                <p className="text-sm text-red-600">{errorMsg}</p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gray-900 py-3 text-sm font-semibold text-white transition hover:bg-black disabled:opacity-60"
              >
                {loading && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />}
                {loading ? "Memproses..." : "Reset Password"}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  )
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-gray-50 text-sm text-gray-600">
          Memuat...
        </div>
      }
    >
      <ResetPasswordContent />
    </Suspense>
  )
}
