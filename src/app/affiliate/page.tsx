"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useApp } from "@/context/AppContext"
import AffiliateDashboardHeader from "@/components/affiliate/dashboard/AffiliateDashboardHeader"
import AffiliateDashboardHero from "@/components/affiliate/dashboard/AffiliateDashboardHero"
import AffiliateDashboardTabs from "@/components/affiliate/dashboard/AffiliateDashboardTabs"
import {
  AffiliateDashboardProvider,
  type AffiliateDashboardTab,
} from "@/components/affiliate/dashboard/AffiliateDashboardContext"
import AffiliateSummaryTab from "@/components/affiliate/dashboard/AffiliateSummaryTab"
import AffiliateProductsTab from "@/components/affiliate/dashboard/AffiliateProductsTab"
import AffiliateHistoryTab from "@/components/affiliate/dashboard/AffiliateHistoryTab"
import AffiliateDashboardDiagnostics from "@/components/affiliate/dashboard/AffiliateDashboardDiagnostics"
import {
  fetchAffiliateDashboardData,
  fetchAffiliateProfileByUser,
  fetchPublishedCommissionRules,
  fetchCurrentPayoutTerms,
  type AffiliateCommissionLedger,
  type AffiliateCommissionRule,
  type AffiliatePayoutTerms,
  type AffiliateProfile,
} from "@/lib/affiliate"
import { computeDashboardStats, computeProductStats } from "@/lib/affiliateDashboardStats"
import {
  buildPreviewLedgerRows,
  mergeLedgerWithPreviews,
  type ReferredOrderRow,
} from "@/lib/affiliateReferredSales"
import {
  pickAffiliateProductDirect,
  pickAffiliateProductViaApi,
  unpickAffiliateProductViaApi,
} from "@/lib/affiliateProductPicks"

function tabFromParam(v: string | null): AffiliateDashboardTab {
  if (v === "products" || v === "history") return v
  return "summary"
}

export default function AffiliateDashboardPage() {
  const { storefrontUser: user, lang } = useApp()
  const en = lang === "EN"
  const router = useRouter()
  const searchParams = useSearchParams()

  const [profile, setProfile] = useState<AffiliateProfile | null>(null)
  const [rules, setRules] = useState<AffiliateCommissionRule[]>([])
  const [pickedProductIds, setPickedProductIds] = useState<Set<string>>(new Set())
  const [ledger, setLedger] = useState<AffiliateCommissionLedger[]>([])
  const [totalClicks, setTotalClicks] = useState(0)
  const [soldByProduct, setSoldByProduct] = useState<Record<string, number>>({})
  const [earnedByProduct, setEarnedByProduct] = useState<Record<string, number>>({})
  const [clicksByProduct, setClicksByProduct] = useState<Record<string, number>>({})
  const [referredOrderCount, setReferredOrderCount] = useState(0)
  const [pendingPaymentOrders, setPendingPaymentOrders] = useState(0)
  const [referredOrdersRaw, setReferredOrdersRaw] = useState<ReferredOrderRow[]>([])
  const [payouts, setPayouts] = useState<import("@/lib/affiliatePayouts").AffiliatePayout[]>([])
  const [diagnostics, setDiagnostics] = useState<
    import("@/lib/affiliateOrderFetch").AffiliateDashboardDiagnostics | undefined
  >()
  const [loadError, setLoadError] = useState<string | undefined>()
  const [awaitingPaymentSoldByProduct, setAwaitingPaymentSoldByProduct] = useState<
    Record<string, number>
  >({})
  const [terms, setTerms] = useState<AffiliatePayoutTerms | null>(null)
  const [loading, setLoading] = useState(true)

  const tab = tabFromParam(searchParams.get("tab"))

  const setTab = useCallback(
    (t: AffiliateDashboardTab) => {
      const q = t === "summary" ? "" : `?tab=${t}`
      router.replace(`/affiliate${q}`, { scroll: false })
    },
    [router]
  )

  const load = useCallback(async () => {
    if (!user?.id) return
    setLoading(true)
    try {
      const [prof, rls, payoutTerms] = await Promise.all([
        fetchAffiliateProfileByUser(user.id),
        fetchPublishedCommissionRules(),
        fetchCurrentPayoutTerms(),
      ])
      setProfile(prof)
      setRules(rls)
      setTerms(payoutTerms)
      if (prof?.id) {
        const dash = await fetchAffiliateDashboardData()
        if (dash) {
          setLoadError(dash.loadError)
          setDiagnostics(dash.diagnostics)
          setTotalClicks(dash.clicks.totalClicks)
          setClicksByProduct(dash.clicks.byProduct)
          setSoldByProduct(dash.referredSummary.soldByProduct)
          setEarnedByProduct(dash.referredSummary.earnedByProduct)
          setAwaitingPaymentSoldByProduct(dash.referredSummary.awaitingPaymentSoldByProduct || {})
          setReferredOrderCount(dash.referredSummary.paidOrderCount)
          setPendingPaymentOrders(dash.referredSummary.pendingPaymentCount)
          setReferredOrdersRaw(dash.referredOrders)
          setPayouts(dash.payouts)
          setPickedProductIds(new Set(dash.pickedProductIds || []))
          const previews = buildPreviewLedgerRows(dash.referredOrders, rls, dash.ledger)
          setLedger(mergeLedgerWithPreviews(dash.ledger, previews))
        }
      } else {
        setLedger([])
        setTotalClicks(0)
        setClicksByProduct({})
        setSoldByProduct({})
        setEarnedByProduct({})
        setReferredOrderCount(0)
        setPendingPaymentOrders(0)
        setReferredOrdersRaw([])
        setPayouts([])
        setPickedProductIds(new Set())
      }
    } finally {
      setLoading(false)
    }
  }, [user?.id])

  useEffect(() => {
    void load()
  }, [load])

  const pickProduct = useCallback(
    async (productId: string) => {
      let res = await pickAffiliateProductViaApi(productId)
      if (!res.ok && profile?.id) {
        res = await pickAffiliateProductDirect(profile.id, productId)
      }
      if (!res.ok) {
        const msg = [res.error, res.hint].filter(Boolean).join("\n\n")
        return { ok: false, error: msg || (en ? "Failed to claim product" : "Gagal mengambil produk") }
      }
      setPickedProductIds((prev) => new Set([...prev, productId]))
      return { ok: true }
    },
    [en, profile?.id]
  )

  const unpickProduct = useCallback(async (productId: string) => {
    const res = await unpickAffiliateProductViaApi(productId)
    if (!res.ok) {
      return { ok: false, error: res.error || (en ? "Failed to release product" : "Gagal melepas produk") }
    }
    setPickedProductIds((prev) => {
      const next = new Set(prev)
      next.delete(productId)
      return next
    })
    return { ok: true }
  }, [en])

  const stats = useMemo(
    () =>
      computeDashboardStats(ledger, rules, {
        totalClicks,
        referredOrderCount,
        pickedProductCount: pickedProductIds.size,
      }),
    [ledger, rules, totalClicks, referredOrderCount, pickedProductIds.size]
  )

  const productStats = useMemo(
    () =>
      computeProductStats(ledger, {
        soldByProduct,
        earnedByProduct,
        clicksByProduct,
      }),
    [ledger, soldByProduct, earnedByProduct, clicksByProduct]
  )

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 text-sm text-gray-500">
        {en ? "Loading dashboard…" : "Memuat dashboard…"}
      </div>
    )
  }

  if (!profile || profile.status !== "active") {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <p className="text-gray-600">
          {en
            ? "Complete registration and wait for admin approval."
            : "Selesaikan pendaftaran dan tunggu persetujuan admin."}
        </p>
        <Link
          href="/affiliate/apply"
          className="mt-4 inline-block text-sm font-semibold text-gray-900 underline"
        >
          {en ? "View application" : "Lihat pengajuan"}
        </Link>
      </div>
    )
  }

  const ctx = {
    en,
    lang,
    userName: user?.name || profile.display_name || "",
    profile,
    rules,
    pickedProductIds,
    pickProduct,
    unpickProduct,
    ledger,
    terms,
    stats,
    totalClicks,
    productStats,
    tab,
    setTab,
    reload: load,
    pendingPaymentOrders,
    referredOrderCount,
    payouts,
    diagnostics,
    loadError,
    awaitingPaymentSoldByProduct,
  }

  return (
    <AffiliateDashboardProvider value={ctx}>
      <div className="min-h-screen bg-gray-50">
        <AffiliateDashboardHeader />
        <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
          <AffiliateDashboardHero />
          <AffiliateDashboardTabs />
          <AffiliateDashboardDiagnostics />
          {tab === "summary" ? <AffiliateSummaryTab /> : null}
          {tab === "products" ? <AffiliateProductsTab /> : null}
          {tab === "history" ? <AffiliateHistoryTab /> : null}
          <footer className="flex flex-wrap gap-4 border-t border-gray-100 pt-6 text-sm text-gray-500">
            <Link href="/affiliate/promo" className="hover:text-gray-900">
              {en ? "Promo materials" : "Materi promosi"}
            </Link>
            <Link href="/affiliate/terms" className="hover:text-gray-900">
              {en ? "Payout terms" : "Syarat pencairan"}
            </Link>
            <Link href="/affiliate/apply" className="hover:text-gray-900">
              {en ? "Application history" : "Riwayat pengajuan"}
            </Link>
          </footer>
        </main>
      </div>
    </AffiliateDashboardProvider>
  )
}
