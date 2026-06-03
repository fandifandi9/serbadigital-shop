"use client"

import { useEffect, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import { useApp } from "@/context/AppContext"
import { redirectToSignIn } from "@/lib/authNavigation"
import {
  fetchAffiliateProfileByUser,
  fetchPendingApplication,
  type AffiliateProfile,
} from "@/lib/affiliate"

export default function AffiliateLayout({ children }: { children: React.ReactNode }) {
  const { storefrontUser: user, lang, ready } = useApp()
  const pathname = usePathname()
  const router = useRouter()
  const en = lang === "EN"

  const [profile, setProfile] = useState<AffiliateProfile | null>(null)
  const [checked, setChecked] = useState(false)

  const isApplyPage = pathname === "/affiliate/apply"
  const isTermsPage = pathname === "/affiliate/terms"
  const isPromoPage = pathname === "/affiliate/promo"
  const isDashboardRoot = pathname === "/affiliate"
  const usesDashboardShell = isDashboardRoot && profile?.status === "active"

  useEffect(() => {
    if (!ready) return
    if (!user) {
      if (!isApplyPage) redirectToSignIn(router)
      return
    }

    const load = async () => {
      const [prof, pending] = await Promise.all([
        fetchAffiliateProfileByUser(user.id),
        fetchPendingApplication(user.id),
      ])
      setProfile(prof)
      setChecked(true)

      const role = String(user.role || "").toLowerCase()
      if (role === "reseller") {
        router.replace("/b2b/catalog")
        return
      }
      if (!prof && !pending && role !== "affiliate" && !isApplyPage) {
        router.replace("/affiliate/apply")
        return
      }

      const needsTerms = prof && prof.payout_terms_status !== "accepted" && prof.status === "active"
      if (needsTerms && !isTermsPage && !isApplyPage) {
        router.replace("/affiliate/terms")
      }
    }

    void load()
  }, [ready, user, router, isApplyPage, isTermsPage])

  if (!ready) return null
  if (!user && !isApplyPage) return null

  if (isApplyPage) {
    return <div className="min-h-screen bg-gray-50">{children}</div>
  }

  if (!checked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 text-sm text-gray-500">
        {en ? "Loading…" : "Memuat…"}
      </div>
    )
  }

  if (usesDashboardShell) {
    return <>{children}</>
  }

  if (isDashboardRoot && profile?.status === "active") {
    return <>{children}</>
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">{children}</div>
    </div>
  )
}
