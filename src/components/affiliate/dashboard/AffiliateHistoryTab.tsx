"use client"

import { Check, Clock, Info } from "lucide-react"
import { payoutCycleLabel } from "@/lib/affiliate"
import { formatRp } from "@/lib/affiliateDashboardStats"
import AffiliateCommissionTable from "./AffiliateCommissionTable"
import AffiliatePayoutHistory from "./AffiliatePayoutHistory"
import { useAffiliateDashboard } from "./AffiliateDashboardContext"

export default function AffiliateHistoryTab() {
  const { en, ledger, stats, terms, payouts } = useAffiliateDashboard()

  const payoutNote = terms
    ? en
      ? `Payout ${payoutCycleLabel(terms.payout_cycle, "EN")} · min. ${formatRp(Number(terms.min_payout) || 0)}`
      : `Pencairan ${payoutCycleLabel(terms.payout_cycle, "ID")} · min. ${formatRp(Number(terms.min_payout) || 0)}`
    : en
      ? "Payout on the 1st and 15th (admin schedule)"
      : "Pencairan setiap tgl 1 & 15 (jadwal admin)"

  const cards = [
    {
      icon: Clock,
      label: en ? "Total commission" : "Total Komisi",
      value: formatRp(stats.totalCommission),
    },
    {
      icon: Clock,
      label: en ? "Awaiting payout" : "Menunggu Pencairan",
      value: formatRp(stats.pendingPayout),
    },
    {
      icon: Check,
      label: en ? "Already paid" : "Sudah Dibayar",
      value: formatRp(stats.paidOut),
    },
  ]

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        {cards.map((c) => (
          <div
            key={c.label}
            className="flex items-start gap-4 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm"
          >
            <c.icon className="mt-0.5 h-5 w-5 text-gray-400" />
            <div>
              <p className="text-xs text-gray-500">{c.label}</p>
              <p className="mt-1 text-xl font-bold text-gray-900">{c.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-gray-100 bg-white shadow-sm">
        <div className="border-b border-gray-100 px-5 py-4">
          <h2 className="font-semibold text-gray-900">
            {en ? "Payout history from admin" : "Riwayat pencairan dari admin"}
          </h2>
          <p className="mt-1 text-xs text-gray-500">
            {en
              ? "Transfer batches after admin marks commissions as paid."
              : "Riwayat transfer setelah admin menandai komisi sebagai dibayar."}
          </p>
        </div>
        <AffiliatePayoutHistory payouts={payouts} ledger={ledger} />
      </div>

      <div className="rounded-2xl border border-gray-100 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-5 py-4">
          <h2 className="font-semibold text-gray-900">
            {en ? "Commission history" : "Riwayat Komisi"}
          </h2>
          <p className="flex items-center gap-1.5 text-xs text-gray-500">
            <Info className="h-3.5 w-3.5" />
            {payoutNote}
          </p>
        </div>
        <AffiliateCommissionTable rows={ledger} />
      </div>

      <div className="rounded-xl border border-gray-100 bg-gray-50 px-4 py-3 text-xs text-gray-600">
        <p className="font-semibold text-gray-800">
          {en ? "Commission status flow" : "Alur status komisi"}
        </p>
        <p className="mt-1">
          {en
            ? "Pending (order recorded) -> Approved (hold passed) -> Paid (admin transfer done)."
            : "Menunggu (pesanan tercatat) -> Disetujui (hold selesai) -> Dibayar (admin sudah transfer)."}
        </p>
      </div>
    </div>
  )
}
