"use client"

import { Suspense, useEffect, useState } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { CheckCircle2, XCircle, Loader2 } from "lucide-react"

function VerifyEmailContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const token = searchParams.get("token") || ""
  const uid = searchParams.get("uid") || ""

  const [status, setStatus] = useState<"loading" | "success" | "already" | "error">("loading")
  const [errorMsg, setErrorMsg] = useState("")

  useEffect(() => {
    if (!token || !uid) {
      setStatus("error")
      setErrorMsg("Link verifikasi tidak valid.")
      return
    }

    const verify = async () => {
      try {
        const res = await fetch("/api/auth/verify-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token, uid }),
        })
        const data = await res.json()

        if (data.already) {
          setStatus("already")
        } else if (data.verified) {
          setStatus("success")
        } else {
          setStatus("error")
          setErrorMsg(data.error || "Verifikasi gagal.")
        }
      } catch {
        setStatus("error")
        setErrorMsg("Terjadi kesalahan. Coba lagi nanti.")
      }
    }

    verify()
  }, [token, uid])

  return (
    <div className="flex min-h-[calc(100vh-5rem)] items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md rounded-2xl border border-gray-100 bg-white p-8 text-center shadow-xl">
        {status === "loading" && (
          <>
            <Loader2 className="mx-auto mb-4 h-12 w-12 animate-spin text-gray-400" />
            <h1 className="text-xl font-bold text-gray-900">Memverifikasi email...</h1>
            <p className="mt-2 text-sm text-gray-500">Mohon tunggu sebentar.</p>
          </>
        )}

        {status === "success" && (
          <>
            <CheckCircle2 className="mx-auto mb-4 h-12 w-12 text-emerald-500" />
            <h1 className="text-xl font-bold text-gray-900">Email Terverifikasi!</h1>
            <p className="mt-2 text-sm text-gray-500">
              Akun Anda sudah aktif. Silakan login untuk mulai belanja.
            </p>
            <button
              onClick={() => router.push("/")}
              className="mt-6 w-full rounded-xl bg-gray-900 py-3 text-sm font-semibold text-white transition hover:bg-black"
            >
              Mulai Belanja
            </button>
          </>
        )}

        {status === "already" && (
          <>
            <CheckCircle2 className="mx-auto mb-4 h-12 w-12 text-blue-500" />
            <h1 className="text-xl font-bold text-gray-900">Sudah Terverifikasi</h1>
            <p className="mt-2 text-sm text-gray-500">
              Email Anda sudah terverifikasi sebelumnya. Silakan login.
            </p>
            <button
              onClick={() => router.push("/")}
              className="mt-6 w-full rounded-xl bg-gray-900 py-3 text-sm font-semibold text-white transition hover:bg-black"
            >
              Ke Beranda
            </button>
          </>
        )}

        {status === "error" && (
          <>
            <XCircle className="mx-auto mb-4 h-12 w-12 text-red-500" />
            <h1 className="text-xl font-bold text-gray-900">Verifikasi Gagal</h1>
            <p className="mt-2 text-sm text-gray-500">{errorMsg}</p>
            <button
              onClick={() => router.push("/")}
              className="mt-6 w-full rounded-xl border border-gray-300 bg-white py-3 text-sm font-semibold text-gray-900 transition hover:bg-gray-50"
            >
              Ke Beranda
            </button>
          </>
        )}
      </div>
    </div>
  )
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-gray-50 text-sm text-gray-600">
          Memuat...
        </div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  )
}
