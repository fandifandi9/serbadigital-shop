"use client"

import { createContext, useContext, type ReactNode } from "react"
import type {
  AffiliateCommissionLedger,
  AffiliateCommissionRule,
  AffiliatePayoutTerms,
  AffiliateProfile,
} from "@/lib/affiliate"
import type { AffiliateDashboardDiagnostics } from "@/lib/affiliateOrderFetch"
import type { AffiliatePayout } from "@/lib/affiliatePayouts"
import type { AffiliateDashboardStats, ProductAffiliateStats } from "@/lib/affiliateDashboardStats"

export type AffiliateDashboardTab = "summary" | "products" | "history"

type Value = {
  en: boolean
  lang: "ID" | "EN"
  userName: string
  profile: AffiliateProfile
  rules: AffiliateCommissionRule[]
  pickedProductIds: Set<string>
  pickProduct: (productId: string) => Promise<{ ok: boolean; error?: string; hint?: string }>
  unpickProduct: (productId: string) => Promise<{ ok: boolean; error?: string }>
  ledger: AffiliateCommissionLedger[]
  terms: AffiliatePayoutTerms | null
  stats: AffiliateDashboardStats
  totalClicks: number
  productStats: Map<string, ProductAffiliateStats>
  referredOrderCount: number
  pendingPaymentOrders: number
  payouts: AffiliatePayout[]
  diagnostics?: AffiliateDashboardDiagnostics
  loadError?: string
  awaitingPaymentSoldByProduct: Record<string, number>
  tab: AffiliateDashboardTab
  setTab: (t: AffiliateDashboardTab) => void
  reload: () => Promise<void>
}

const Ctx = createContext<Value | null>(null)

export function AffiliateDashboardProvider({
  value,
  children,
}: {
  value: Value
  children: ReactNode
}) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAffiliateDashboard() {
  const v = useContext(Ctx)
  if (!v) throw new Error("useAffiliateDashboard must be used within provider")
  return v
}
