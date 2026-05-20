"use client"

import { pbFile } from "@/lib/pbImage"
import { topProductsFromStatsMap, formatRpShort } from "@/lib/affiliateDashboardStats"
import { useAffiliateDashboard } from "./AffiliateDashboardContext"

const TOP_LIMIT = 5

type Props = {
  compact?: boolean
}

export default function AffiliateTopProducts({ compact = false }: Props) {
  const { en, ledger, productStats, rules } = useAffiliateDashboard()
  const top = topProductsFromStatsMap(productStats, ledger, rules, TOP_LIMIT)
  const display = compact ? top.slice(0, TOP_LIMIT) : top

  if (display.length === 0) {
    return (
      <p className="text-sm text-gray-500">
        {en ? "No sales yet." : "Belum ada penjualan."}
      </p>
    )
  }

  return (
    <ul className="space-y-4">
      {display.map((p, i) => {
        const ruleProd = rules.find((r) => r.product === p.productId)?.expand?.product
        const rowProd = ledger.find((r) => r.product === p.productId)?.expand?.product
        const prod = rowProd || ruleProd
        const img =
          prod?.image?.[0] && p.productId
            ? pbFile("products", p.productId, prod.image[0])
            : "/placeholder.png"
        return (
          <li key={p.productId} className="flex items-center gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gray-100 text-xs font-bold text-gray-600">
              {i + 1}
            </span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={img} alt="" className="h-10 w-10 rounded-lg object-cover" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-gray-900">{p.name}</p>
              <p className="text-xs text-gray-500">
                {p.sold} {en ? "sold" : "terjual"} · {formatRpShort(p.earned)}
              </p>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
