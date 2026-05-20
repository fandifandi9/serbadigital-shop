"use client"

import {
  ledgerStatusBadgeClass,
  ledgerStatusLabel,
  type AffiliateCommissionLedger,
} from "@/lib/affiliate"
import { formatRp, ledgerCustomerLabel } from "@/lib/affiliateDashboardStats"
import { useAffiliateDashboard } from "./AffiliateDashboardContext"

type Props = {
  rows: AffiliateCommissionLedger[]
  compact?: boolean
}

export default function AffiliateCommissionTable({ rows, compact = false }: Props) {
  const { en } = useAffiliateDashboard()
  const lang = en ? "EN" : "ID"
  const display = compact ? rows.slice(0, 5) : rows

  if (display.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-gray-500">
        {en
          ? "No commissions yet. Share your referral link to start earning."
          : "Belum ada komisi. Bagikan link referral untuk mulai menghasilkan."}
      </p>
    )
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead>
          <tr className="border-b border-gray-100 text-xs font-semibold uppercase tracking-wide text-gray-400">
            <th className="px-4 py-3">{en ? "Date" : "Tanggal"}</th>
            <th className="px-4 py-3">{en ? "Product" : "Produk"}</th>
            <th className="px-4 py-3">{en ? "Customer" : "Pelanggan"}</th>
            <th className="px-4 py-3 text-right">{en ? "Order value" : "Nilai Order"}</th>
            <th className="px-4 py-3 text-right">{en ? "Commission" : "Komisi"}</th>
            <th className="px-4 py-3">{en ? "Status" : "Status"}</th>
          </tr>
        </thead>
        <tbody>
          {display.map((row) => {
            const productName =
              row.expand?.product?.name_id || row.expand?.product?.name_en || "—"
            const isPreview = String(row.id).startsWith("preview-")
            return (
              <tr key={row.id} className="border-b border-gray-50 last:border-0">
                <td className="px-4 py-3 text-gray-600">
                  {row.created
                    ? new Date(row.created).toLocaleDateString("id-ID", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })
                    : "—"}
                </td>
                <td className="max-w-[200px] truncate px-4 py-3 font-medium text-gray-900">
                  {productName}
                </td>
                <td className="px-4 py-3 text-gray-600">{ledgerCustomerLabel(row)}</td>
                <td className="px-4 py-3 text-right text-gray-600">
                  {formatRp(Number(row.sale_amount) || 0)}
                </td>
                <td className="px-4 py-3 text-right font-semibold text-gray-900">
                  +{formatRp(Number(row.commission_amount) || 0)}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                      isPreview
                        ? "bg-sky-100 text-sky-700"
                        : ledgerStatusBadgeClass(row.status)
                    }`}
                  >
                    {isPreview
                      ? en
                        ? "Awaiting record"
                        : "Menunggu dicatat"
                      : ledgerStatusLabel(row.status, lang)}
                  </span>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
