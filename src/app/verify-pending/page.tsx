"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Mail, RefreshCw } from "lucide-react"
import { useApp } from "@/context/AppContext"

export default function VerifyPendingPage() {
  const router = useRouter()
  const { storefrontUser: user } = useApp()
  const [resending, setResending] = useState(false)
  const [resent, setResent] = useState(false)

  const handleResend = async () => {
    if (!user?.id || resending) return
    setResending(true)
    try {
      const res = await fetch("/api/auth/send-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id }),
      })
      const data = await res.json()
      if (data.sent || data.already) {
        setResent(true)
      }
    } catch {
      // silently fail
    } finally {
      setResending(false)
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-5rem)] items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md rounded-2xl border border-gray-100 bg-white p-8 text-center shadow-xl">
        <Mail className="mx-auto mb-4 h-12 w-12 text-blue-500" />
        <h1 className="text-xl font-bold text-gray-900">Verifikasi Email Anda</h1>
        <p className="mt-2 text-sm text-gray-500">
          Kami telah mengirim link verifikasi ke email Anda
          {user?.email ? <> (<strong>{user.email}</strong>)</> : null}.
          Silakan cek inbox dan klik link untuk mengaktifkan akun.
        </p>
        <p className="mt-3 text-xs text-gray-400">
          Cek juga folder spam/junk jika tidak menemukan email.
        </p>

        <div className="mt-6 space-y-3">
          <button
            onClick={handleResend}
            disabled={resending || resent}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-gray-300 bg-white py-3 text-sm font-semibold text-gray-900 transition hover:bg-gray-50 disabled:opacity-60"
          >
            <RefreshCw size={16} className={resending ? "animate-spin" : ""} />
            {resent ? "Email terkirim!" : resending ? "Mengirim..." : "Kirim Ulang Email"}
          </button>

          <button
            onClick={() => router.push("/")}
            className="w-full rounded-xl bg-gray-900 py-3 text-sm font-semibold text-white transition hover:bg-black"
          >
            Ke Beranda
          </button>
        </div>
      </div>
    </div>
  )
}
