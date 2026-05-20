"use client"

import { useEffect, useRef } from "react"
import { usePathname, useSearchParams } from "next/navigation"
import { captureAffiliateRefFromHref, captureAffiliateRefFromUrl } from "@/lib/affiliateReferral"
import { trackAffiliateLandingClick } from "@/lib/affiliateTrackVisit"

/** Tangkap ?ref= di semua halaman toko. Klik hanya dicatat saat ?ref= ada di URL (1x per sesi). */
export default function AffiliateRefCapture() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const lastTrackedRef = useRef<string | null>(null)

  useEffect(() => {
    captureAffiliateRefFromUrl(searchParams.toString())
    if (typeof window !== "undefined") {
      captureAffiliateRefFromHref(window.location.href)
    }

    const refInUrl = searchParams.get("ref")?.trim()
    if (!refInUrl) return

    if (lastTrackedRef.current === refInUrl) return
    lastTrackedRef.current = refInUrl

    void trackAffiliateLandingClick(refInUrl, pathname)
  }, [pathname, searchParams])

  return null
}
