"use client"

import { Suspense, useEffect } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useApp } from "@/context/AppContext"
import {
  completeStorefrontAuthRedirect,
  isSafeInternalPath,
  setAuthReturnTo,
} from "@/lib/authNavigation"
import { captureAffiliateRefFromUrl } from "@/lib/affiliateReferral"

function LoginRedirectContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { setShowLogin, lang, ready, storefrontUser } = useApp()

  useEffect(() => {
    captureAffiliateRefFromUrl(searchParams.toString())

    const next = searchParams.get("next")?.trim() || ""
    if (next && isSafeInternalPath(next)) {
      setAuthReturnTo(next)
    }

    const dest = next && isSafeInternalPath(next) ? next : "/"
    router.replace(dest)
    queueMicrotask(() => setShowLogin(true))
    const t = window.setTimeout(() => setShowLogin(true), 120)
    return () => window.clearTimeout(t)
  }, [router, searchParams, setShowLogin])

  useEffect(() => {
    if (!ready || !storefrontUser) return
    setShowLogin(false)
    completeStorefrontAuthRedirect(router, storefrontUser.role, {
      preferAffiliateDashboard: true,
    })
  }, [ready, storefrontUser, router, setShowLogin])

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 text-sm text-gray-600">
      {lang === "EN" ? "Opening sign in…" : "Membuka halaman masuk…"}
    </div>
  )
}

export default function LoginRedirectPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-gray-50 text-sm text-gray-600">
          Memuat…
        </div>
      }
    >
      <LoginRedirectContent />
    </Suspense>
  )
}
