"use client"

import BrandMark from "@/components/brand/BrandMark"
import { Copy, Link2 } from "lucide-react"
import { affiliateReferralUrl } from "@/lib/affiliate"
import { useAffiliateDashboard } from "./AffiliateDashboardContext"

export default function AffiliateDashboardHeader() {
  const { en, profile, userName } = useAffiliateDashboard()
  const code = profile.referral_code || ""
  const initial = (userName || code || "A").charAt(0).toUpperCase()

  const copyCode = async () => {
    if (!code) return
    await navigator.clipboard.writeText(affiliateReferralUrl(code))
    alert(en ? "Referral link copied!" : "Link referral disalin!")
  }

  return (
    <header className="border-b border-gray-100 bg-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <div className="flex items-center gap-3">
          <BrandMark href="/" variant="short" size="md" />
          <span className="hidden text-gray-300 sm:inline">|</span>
          <span className="hidden text-sm font-medium text-gray-600 sm:inline">
            {en ? "Affiliate Dashboard" : "Dashboard Affiliate"}
          </span>
        </div>
        <div className="flex items-center gap-3">
          {code ? (
            <button
              type="button"
              onClick={() => void copyCode()}
              className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-gray-50 px-3 py-1.5 font-mono text-xs font-semibold text-gray-800 hover:bg-gray-100 sm:px-4 sm:text-sm"
            >
              <Link2 className="h-3.5 w-3.5 text-gray-500" />
              {code}
              <Copy className="h-3.5 w-3.5 text-gray-400" />
            </button>
          ) : null}
          <span
            className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900 text-sm font-bold text-white"
            title={userName}
          >
            {initial}
          </span>
        </div>
      </div>
    </header>
  )
}
