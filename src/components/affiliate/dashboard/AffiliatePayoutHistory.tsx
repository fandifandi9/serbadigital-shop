"use client"

import { Banknote } from "lucide-react"
import { buildPayoutTimeline, type AffiliatePayout } from "@/lib/affiliatePayouts"
import type { AffiliateCommissionLedger } from "@/lib/affiliate"
import { formatRp } from "@/lib/affiliateDashboardStats"
import { useAffiliateDashboard } from "./AffiliateDashboardContext"

type Props = {
  payouts: AffiliatePayout[]
  ledger: AffiliateCommissionLedger[]
}

export default function AffiliatePayoutHistory({ payouts, ledger }: Props) {
  const { en } = useAffiliateDashboard()
  const timeline = buildPayoutTimeline(payouts, ledger)

  if (timeline.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-gray-500">
        {en
          ? "No payouts from admin yet. Commissions move: Pending → Approved → Paid."
          : "Belum ada pencairan dari admin. Alur komisi: Menunggu → Disetujui → Dibayar."}
      </p>
    )
  }

  return (
    <ul className="divide-y divide-gray-100">
      {timeline.map((item) => (
        <li key={item.id} className="flex items-start gap-4 px-5 py-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <Banknote className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-gray-900">{formatRp(item.amount)}</p>
            <p className="text-sm text-gray-600">
              {item.commissionCount}{" "}
              {en ? "commission line(s)" : "baris komisi"}
              {item.date
                ? ` · ${new Date(item.date).toLocaleDateString("id-ID", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}`
                : ""}
            </p>
            {item.note ? <p className="mt-1 text-xs text-gray-500">{item.note}</p> : null}
          </div>
          <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
            {en ? "Paid" : "Terbayar"}
          </span>
        </li>
      ))}
    </ul>
  )
}
