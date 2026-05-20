"use client"

import { Copy, Link2, Percent, ShoppingBag, Zap } from "lucide-react"
import AffiliateCommissionTable from "./AffiliateCommissionTable"
import AffiliateTopProducts from "./AffiliateTopProducts"
import { totalUnitsSold } from "@/lib/affiliateDashboardStats"
import { useAffiliateDashboard } from "./AffiliateDashboardContext"

export default function AffiliateSummaryTab() {
  const {
    en,
    profile,
    ledger,
    stats,
    totalClicks,
    productStats,
    setTab,
    referredOrderCount,
    pendingPaymentOrders,
  } = useAffiliateDashboard()
  const code = profile.referral_code || ""
  const unitsSold = totalUnitsSold(productStats)

  const copyCode = async () => {
    if (!code) return
    await navigator.clipboard.writeText(code)
    alert(en ? "Code copied!" : "Kode disalin!")
  }

  const statCards = [
    {
      label: en ? "Total referral clicks" : "Total Klik Referral",
      value: String(totalClicks),
      sub: en ? "from all referral links" : "dari semua link referral",
      icon: Zap,
    },
    {
      label: en ? "Total conversions" : "Total Konversi",
      value: String(stats.conversions),
      sub:
        pendingPaymentOrders > 0
          ? en
            ? `${referredOrderCount} paid, ${pendingPaymentOrders} awaiting payment`
            : `${referredOrderCount} lunas, ${pendingPaymentOrders} menunggu bayar`
          : en
            ? "successful referral orders"
            : "pesanan referral berhasil",
      icon: ShoppingBag,
    },
    {
      label: en ? "Conversion rate" : "Tingkat Konversi",
      value: `${stats.conversionRate}%`,
      sub: en ? "clicks to purchase" : "klik ke beli",
      icon: Percent,
    },
    {
      label: en ? "Active products" : "Produk Aktif",
      value: String(stats.activeProducts),
      sub:
        unitsSold > 0
          ? en
            ? `${unitsSold} units sold total`
            : `${unitsSold} unit terjual total`
          : en
            ? "you are promoting"
            : "sedang Anda promosikan",
      icon: Link2,
    },
  ]

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((c) => (
          <div
            key={c.label}
            className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm"
          >
            <c.icon className="h-5 w-5 text-gray-400" />
            <p className="mt-3 text-2xl font-bold text-gray-900">{c.value}</p>
            <p className="text-sm font-medium text-gray-800">{c.label}</p>
            <p className="mt-0.5 text-xs text-gray-400">{c.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <div className="rounded-2xl border border-gray-100 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
              <h2 className="font-semibold text-gray-900">
                {en ? "Recent commissions" : "Komisi Terbaru"}
              </h2>
              <button
                type="button"
                onClick={() => setTab("history")}
                className="text-sm font-medium text-gray-600 hover:text-gray-900"
              >
                {en ? "View all" : "Lihat semua"} &rarr;
              </button>
            </div>
            <AffiliateCommissionTable rows={ledger} compact />
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <h3 className="font-semibold text-gray-900">
              {en ? "Top 5 products" : "5 Produk Terlaris"}
            </h3>
            <div className="mt-4">
              <AffiliateTopProducts compact />
            </div>
          </div>

          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <h3 className="font-semibold text-gray-900">
              {en ? "My referral code" : "Kode Referral Saya"}
            </h3>
            <div className="mt-3 flex items-center gap-2 rounded-xl bg-gray-50 px-4 py-3">
              <span className="flex-1 font-mono text-lg font-bold tracking-wide text-gray-900">
                {code || "-"}
              </span>
              <button
                type="button"
                onClick={() => void copyCode()}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-200"
                aria-label={en ? "Copy" : "Salin"}
              >
                <Copy className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
