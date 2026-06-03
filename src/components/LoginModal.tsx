"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Eye, EyeOff, X } from "lucide-react"
import { useApp } from "@/context/AppContext"
import { pb } from "@/lib/pocketbase"

import { STOREFRONT_ROLES } from "@/lib/authRoles"
import { completeStorefrontAuthRedirect, getAuthReturnTo } from "@/lib/authNavigation"
import { getStoredAffiliateRef } from "@/lib/affiliateReferral"
import { normalizeEmailForAuth } from "@/lib/emailAuth"
import BrandMark from "@/components/brand/BrandMark"

export default function LoginModal() {
  const { showLogin, setShowLogin, setUser } = useApp()
  const router = useRouter()

  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)

  if (!showLogin) return null

  const handleLogin = async () => {
    setLoading(true)

    try {
      const auth = await pb.collection("users").authWithPassword(normalizeEmailForAuth(email), password)
      const role = auth.record.role

      if (!STOREFRONT_ROLES.has(role)) {
        pb.authStore.clear()
        alert("Akun admin hanya bisa login lewat halaman admin")
        return
      }

      setUser({
        id: auth.record.id,
        name: auth.record.name,
        email: auth.record.email,
        role,
      })

      setShowLogin(false)
      completeStorefrontAuthRedirect(router, role, { preferAffiliateDashboard: true })
    } catch {
      alert("Email / Password salah")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-md"
        onClick={() => setShowLogin(false)}
      />

      <div className="relative w-full max-w-md animate-fadeIn rounded-2xl bg-white p-8 shadow-2xl">
        <button
          type="button"
          onClick={() => setShowLogin(false)}
          className="absolute right-4 top-4 text-gray-400 hover:text-black"
        >
          <X size={20} />
        </button>

        <div className="mb-4 flex justify-center">
          <BrandMark href="/" variant="full" size="md" />
        </div>

        <h2 className="mb-2 text-center text-2xl font-bold">Welcome Back</h2>

        <p className="mb-6 text-center text-sm text-gray-500">
          Login untuk customer, reseller, atau affiliate
        </p>

        <input
          type="email"
          placeholder="Email"
          className="mb-4 w-full rounded-lg border px-4 py-3 transition focus:outline-none focus:ring-2 focus:ring-black"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <div className="relative mb-2">
          <input
            type={showPassword ? "text" : "password"}
            placeholder="Password"
            autoComplete="current-password"
            className="w-full rounded-lg border py-3 pl-4 pr-12 transition focus:outline-none focus:ring-2 focus:ring-black"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-2 text-gray-500 transition hover:bg-gray-100 hover:text-gray-800"
            aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
            aria-pressed={showPassword}
          >
            {showPassword ? <EyeOff size={20} aria-hidden /> : <Eye size={20} aria-hidden />}
          </button>
        </div>

        <div className="mb-4 text-right">
          <button
            type="button"
            onClick={() => {
              setShowLogin(false)
              router.push("/forgot-password")
            }}
            className="text-xs text-gray-500 hover:text-black"
          >
            Lupa password?
          </button>
        </div>

        <button
          type="button"
          onClick={handleLogin}
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-black py-3 text-white transition hover:opacity-90"
        >
          {loading && <div className="h-4 w-4 animate-spin rounded-full border-2 border-t-transparent border-white" />}
          {loading ? "Loading..." : "Login"}
        </button>

        <div className="my-5 flex items-center">
          <div className="h-px flex-1 bg-gray-200" />
          <span className="px-3 text-xs text-gray-400">OR</span>
          <div className="h-px flex-1 bg-gray-200" />
        </div>

        <button className="flex w-full items-center justify-center gap-2 rounded-lg border py-3 transition hover:bg-gray-50">
          <img
            src="https://www.svgrepo.com/show/475656/google-color.svg"
            alt="Google"
            className="w-5"
          />
          Continue with Google
        </button>

        <p className="mt-6 text-center text-sm">
          Belum punya akun?{" "}
          <button
            type="button"
            onClick={() => {
              setShowLogin(false)
              const params = new URLSearchParams()
              const next = getAuthReturnTo()
              const ref = getStoredAffiliateRef()
              if (next) params.set("next", next)
              if (ref) params.set("ref", ref)
              const qs = params.toString()
              router.push(qs ? `/register?${qs}` : "/register")
            }}
            className="font-semibold hover:underline"
          >
            Daftar
          </button>
        </p>
      </div>
    </div>
  )
}
