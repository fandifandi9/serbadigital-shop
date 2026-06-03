"use client"

import { Suspense, useEffect, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Eye, EyeOff, X } from "lucide-react"
import { useApp } from "@/context/AppContext"
import { pb } from "@/lib/pocketbase"
import { STOREFRONT_ROLES } from "@/lib/authRoles"
import {
  completeStorefrontAuthRedirect,
  isSafeInternalPath,
  redirectToSignIn,
  setAuthReturnTo,
} from "@/lib/authNavigation"
import { captureAffiliateRefFromUrl } from "@/lib/affiliateReferral"
import { normalizeEmailForAuth, suggestEmailTypoFix } from "@/lib/emailAuth"

const inputClass =
  "w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 transition placeholder:text-gray-400 focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-900/10"

function RegisterPageContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { storefrontUser: user, ready, setShowLogin, lang, setUser, setToast } = useApp()
  const en = lang === "EN"

  useEffect(() => {
    setShowLogin(false)
    captureAffiliateRefFromUrl(searchParams.toString())
    const next = searchParams.get("next")?.trim() || ""
    if (next && isSafeInternalPath(next)) setAuthReturnTo(next)
  }, [setShowLogin, searchParams])

  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!ready) return
    if (user?.id) {
      completeStorefrontAuthRedirect(router, user.role, { preferAffiliateDashboard: true })
    }
  }, [ready, user?.id, user?.role, router])

  const goHome = () => {
    router.replace("/")
  }

  const openSignIn = () => {
    const next = searchParams.get("next")?.trim()
    if (next && isSafeInternalPath(next)) {
      redirectToSignIn(router, next)
      return
    }
    router.replace("/")
    setShowLogin(true)
  }

  const handleRegister = async () => {
    const trimmedName = name.trim()
    const trimmedEmail = normalizeEmailForAuth(email)

    if (!trimmedName) {
      alert(en ? "Name is required." : "Nama wajib diisi.")
      return
    }
    if (!trimmedEmail) {
      alert(en ? "Email is required." : "Email wajib diisi.")
      return
    }
    if (password.length < 8) {
      alert(en ? "Password must be at least 8 characters." : "Password minimal 8 karakter.")
      return
    }
    if (password !== confirmPassword) {
      alert(en ? "Passwords do not match." : "Password tidak sama.")
      return
    }

    const typoFix = suggestEmailTypoFix(trimmedEmail)
    if (typoFix) {
      const ok = window.confirm(
        en
          ? `Did you mean ${typoFix}? Click OK to use that email, or Cancel to keep ${trimmedEmail}.`
          : `Apakah maksud Anda ${typoFix}? Klik OK untuk memakai email itu, atau Batal untuk tetap memakai ${trimmedEmail}.`
      )
      if (ok) {
        setEmail(typoFix)
        alert(
          en
            ? "Email updated. Please submit registration again."
            : "Email diperbarui. Silakan kirim pendaftaran lagi."
        )
        return
      }
    }

    setLoading(true)

    try {
      const checkRes = await fetch("/api/auth/check-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmedEmail }),
      })
      if (checkRes.ok) {
        const check = (await checkRes.json()) as { exists?: boolean }
        if (check.exists) {
          alert(
            en
              ? "This email is already registered. Please sign in."
              : "Email sudah terdaftar. Silakan masuk."
          )
          openSignIn()
          return
        }
      }

      const newUser = await pb.collection("users").create({
        name: trimmedName,
        email: trimmedEmail,
        password,
        passwordConfirm: confirmPassword,
        role: "customer",
      })

      // Send verification email
      try {
        await fetch("/api/auth/send-verification", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId: newUser.id }),
        })
      } catch {
        // Non-critical: user can resend later
      }

      const auth = await pb.collection("users").authWithPassword(trimmedEmail, password)
      const role = auth.record.role
      if (!STOREFRONT_ROLES.has(role)) {
        pb.authStore.clear()
        alert(en ? "Account created but sign-in failed." : "Akun dibuat tetapi gagal masuk.")
        openSignIn()
        return
      }

      setUser({
        id: auth.record.id,
        name: auth.record.name,
        email: auth.record.email,
        role,
      })

      setToast({
        type: "success",
        message: en
          ? "Registration successful! Please check your email to verify."
          : "Pendaftaran berhasil! Cek email untuk verifikasi.",
      })

      router.push("/verify-pending")
    } catch (err) {
      const msg = String((err as { message?: string })?.message || "")
      if (/unique|already|exists/i.test(msg)) {
        alert(
          en
            ? "This email is already registered. Please sign in."
            : "Email sudah terdaftar. Silakan masuk."
        )
        openSignIn()
      } else {
        alert(en ? "Registration failed. Check email or try again." : "Gagal mendaftar. Periksa email atau coba lagi.")
      }
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-5rem)] items-center justify-center bg-gray-50 px-4 py-10 sm:py-14">
      <div className="relative w-full max-w-md rounded-2xl border border-gray-100 bg-white p-6 shadow-xl sm:p-8">
        <button
          type="button"
          onClick={goHome}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-gray-400 transition hover:bg-gray-100 hover:text-gray-900"
          aria-label={en ? "Close" : "Tutup"}
        >
          <X size={20} aria-hidden />
        </button>

        <div className="mb-6 pr-8 text-center">
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">
            {en ? "Create account" : "Daftar akun"}
          </h1>
          <p className="mt-1.5 text-sm text-gray-500">
            {en ? "Join Serbadigital to shop and track orders." : "Bergabung untuk belanja dan lacak pesanan."}
          </p>
        </div>

        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            void handleRegister()
          }}
        >
          <div>
            <label htmlFor="reg-name" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500">
              {en ? "Name" : "Nama"}
            </label>
            <input
              id="reg-name"
              type="text"
              autoComplete="name"
              placeholder={en ? "Your name" : "Nama lengkap"}
              className={inputClass}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="reg-email" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500">
              Email
            </label>
            <input
              id="reg-email"
              type="email"
              autoComplete="email"
              placeholder="email@contoh.com"
              className={inputClass}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="reg-password" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500">
              Password
            </label>
            <div className="relative">
              <input
                id="reg-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder={en ? "Min. 8 characters" : "Min. 8 karakter"}
                className={`${inputClass} pr-12`}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-gray-500 transition hover:bg-gray-100 hover:text-gray-800"
                aria-label={showPassword ? (en ? "Hide password" : "Sembunyikan password") : en ? "Show password" : "Tampilkan password"}
                aria-pressed={showPassword}
              >
                {showPassword ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="reg-confirm" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500">
              {en ? "Confirm password" : "Konfirmasi password"}
            </label>
            <div className="relative">
              <input
                id="reg-confirm"
                type={showConfirmPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder={en ? "Repeat password" : "Ulangi password"}
                className={`${inputClass} pr-12`}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-gray-500 transition hover:bg-gray-100 hover:text-gray-800"
                aria-label={
                  showConfirmPassword
                    ? en
                      ? "Hide confirm password"
                      : "Sembunyikan konfirmasi"
                    : en
                      ? "Show confirm password"
                      : "Tampilkan konfirmasi"
                }
                aria-pressed={showConfirmPassword}
              >
                {showConfirmPassword ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gray-900 py-3 text-sm font-semibold text-white transition hover:bg-black disabled:opacity-60"
          >
            {loading ? (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" aria-hidden />
            ) : null}
            {loading ? (en ? "Creating…" : "Memproses…") : en ? "Register" : "Daftar"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-gray-500">
          {en ? "Already have an account? " : "Sudah punya akun? "}
          <button type="button" onClick={openSignIn} className="font-semibold text-gray-900 hover:underline">
            {en ? "Sign in" : "Masuk"}
          </button>
        </p>
      </div>
    </div>
  )
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-gray-50 text-sm text-gray-600">
          Memuat…
        </div>
      }
    >
      <RegisterPageContent />
    </Suspense>
  )
}
