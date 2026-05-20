"use client"

import { BarChart3, Clock, Link2 } from "lucide-react"
import type { AffiliateDashboardTab } from "./AffiliateDashboardContext"
import { useAffiliateDashboard } from "./AffiliateDashboardContext"

const TABS: { id: AffiliateDashboardTab; labelId: string; labelEn: string; Icon: typeof BarChart3 }[] = [
  { id: "summary", labelId: "Ringkasan", labelEn: "Summary", Icon: BarChart3 },
  { id: "products", labelId: "Produk & Link", labelEn: "Products & Links", Icon: Link2 },
  { id: "history", labelId: "Riwayat Komisi", labelEn: "Commission history", Icon: Clock },
]

export default function AffiliateDashboardTabs() {
  const { en, tab, setTab } = useAffiliateDashboard()

  return (
    <nav className="flex flex-wrap gap-2 border-b border-gray-100 pb-1">
      {TABS.map(({ id, labelId, labelEn, Icon }) => {
        const active = tab === id
        return (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition ${
              active
                ? "bg-white text-gray-900 shadow-sm ring-1 ring-gray-200"
                : "text-gray-500 hover:bg-white/80 hover:text-gray-800"
            }`}
          >
            <Icon className="h-4 w-4" />
            {en ? labelEn : labelId}
          </button>
        )
      })}
    </nav>
  )
}
