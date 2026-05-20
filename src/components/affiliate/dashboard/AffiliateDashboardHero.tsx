"use client"

import { BarChart3, Coins, Clock } from "lucide-react"
import { formatRp } from "@/lib/affiliateDashboardStats"
import { useAffiliateDashboard } from "./AffiliateDashboardContext"

export default function AffiliateDashboardHero() {
  const { en, userName, profile, stats } = useAffiliateDashboard()
  const commissionLabel =
    stats.maxCommissionPercent > 0
      ? en
        ? `Commission ${stats.maxCommissionPercent}%`
        : `Komisi ${stats.maxCommissionPercent}%`
      : en
        ? "Affiliate"
        : "Affiliate"

  return (
    <section className="rounded-2xl bg-slate-900 p-6 text-white shadow-lg sm:p-8">
      <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-sm text-slate-400">
            {en ? "Welcome back," : "Selamat datang kembali,"}
          </p>
          <h1 className="mt-1 text-2xl font-bold sm:text-3xl">
            {profile.display_name || userName}
          </h1>
          <div className="mt-4 flex flex-wrap gap-2">
            <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-slate-200">
              {commissionLabel}
            </span>
            <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-medium text-emerald-300">
              ● {profile.status === "active" ? (en ? "Active" : "Aktif") : profile.status}
            </span>
            <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-slate-300">
              {stats.activeProducts} {en ? "affiliated products" : "produk diafiliasikan"}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-6 sm:gap-10">
          <HeroStat
            icon={<Coins className="h-5 w-5 text-slate-400" />}
            label={en ? "Total commission" : "Total Komisi"}
            value={formatRp(stats.totalCommission)}
          />
          <HeroStat
            icon={<Clock className="h-5 w-5 text-slate-400" />}
            label="Pending"
            value={formatRp(stats.pendingPayout)}
          />
          <HeroStat
            icon={<BarChart3 className="h-5 w-5 text-slate-400" />}
            label={en ? "Conversion" : "Konversi"}
            value={`${stats.conversionRate}%`}
            hint={
              stats.conversions > 0
                ? en
                  ? `${stats.conversions} paid order(s)`
                  : `${stats.conversions} pesanan lunas`
                : undefined
            }
          />
        </div>
      </div>
    </section>
  )
}

function HeroStat({
  icon,
  label,
  value,
  hint,
}: {
  icon: React.ReactNode
  label: string
  value: string
  hint?: string
}) {
  return (
    <div>
      <div className="mb-2">{icon}</div>
      <p className="text-xs text-slate-400">{label}</p>
      <p className="mt-0.5 text-lg font-bold sm:text-xl">{value}</p>
      {hint ? <p className="mt-0.5 text-[10px] text-slate-500">{hint}</p> : null}
    </div>
  )
}
