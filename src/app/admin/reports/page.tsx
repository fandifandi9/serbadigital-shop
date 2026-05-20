"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { pb } from "@/lib/pocketbase"
import { formatCurrencyId } from "@/lib/formatCurrency"
import {
  buildSalesReport,
  ORDER_STATUS_LABELS,
  REPORT_PERIOD_OPTIONS,
  type AdminReportOrder,
  type ReportPeriod,
} from "@/lib/adminReports"
import { BarChart3, Package, ShoppingCart, Wallet } from "lucide-react"

export default function AdminReportsPage() {
  const [orders, setOrders] = useState<AdminReportOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [period, setPeriod] = useState<ReportPeriod>("30d")

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      try {
        const rows = await pb.collection("orders").getFullList<AdminReportOrder>({
          sort: "-created",
          fields:
            "id,user_id,total,grand_total,status,payment_status,created,items,order_number",
        })
        setOrders(rows || [])
      } catch (err) {
        console.error("LOAD REPORTS ERROR:", err)
        setOrders([])
      } finally {
        setLoading(false)
      }
    }

    void load()
  }, [])

  const report = useMemo(() => buildSalesReport(orders, period), [orders, period])

  const statusRows = useMemo(() => {
    const order = ["pending", "processing", "shipped", "completed", "cancelled"]
    return order
      .filter((s) => (report.byStatus[s] || 0) > 0)
      .map((s) => ({
        key: s,
        label: ORDER_STATUS_LABELS[s] || s,
        count: report.byStatus[s] || 0,
      }))
  }, [report.byStatus])

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white px-6 py-5 shadow-sm">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500">Laporan</p>
        <h1 className="mt-1 text-2xl font-semibold text-slate-900">Ringkasan penjualan</h1>
        <p className="mt-1 text-sm text-slate-500">
          Omzet dan performa pesanan berdasarkan data pesanan di toko Anda.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {REPORT_PERIOD_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            disabled={loading}
            onClick={() => setPeriod(opt.value)}
            className={`rounded-xl px-4 py-2 text-sm font-medium transition ${
              period === opt.value ? "bg-slate-900 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Memuat laporan…</p>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-3 inline-flex rounded-xl bg-emerald-50 p-2 text-emerald-700">
                <Wallet size={18} />
              </div>
              <p className="text-sm text-slate-500">Omzet (lunas)</p>
              <p className="mt-1 text-2xl font-semibold text-slate-900">{formatCurrencyId(report.grossRevenue)}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-3 inline-flex rounded-xl bg-slate-100 p-2 text-slate-700">
                <ShoppingCart size={18} />
              </div>
              <p className="text-sm text-slate-500">Total pesanan</p>
              <p className="mt-1 text-2xl font-semibold text-slate-900">{report.totalOrders}</p>
              <p className="mt-1 text-xs text-slate-500">{report.paidOrders} sudah lunas</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-3 inline-flex rounded-xl bg-amber-50 p-2 text-amber-700">
                <BarChart3 size={18} />
              </div>
              <p className="text-sm text-slate-500">Rata-rata nilai pesanan</p>
              <p className="mt-1 text-2xl font-semibold text-slate-900">
                {formatCurrencyId(report.averageOrderValue)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-3 inline-flex rounded-xl bg-blue-50 p-2 text-blue-700">
                <Package size={18} />
              </div>
              <p className="text-sm text-slate-500">Item terjual (lunas)</p>
              <p className="mt-1 text-2xl font-semibold text-slate-900">{report.itemsSold}</p>
              <p className="mt-1 text-xs text-slate-500">
                {report.pendingPayment} menunggu bayar · {report.cancelledOrders} batal
              </p>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="font-semibold text-slate-900">Pesanan per status</h2>
              <ul className="mt-4 space-y-3">
                {statusRows.length === 0 && (
                  <li className="text-sm text-slate-500">Belum ada pesanan pada periode ini.</li>
                )}
                {statusRows.map((row) => {
                  const pct =
                    report.totalOrders > 0 ? Math.round((row.count / report.totalOrders) * 100) : 0
                  return (
                    <li key={row.key}>
                      <div className="mb-1 flex justify-between text-sm">
                        <span className="text-slate-700">{row.label}</span>
                        <span className="font-medium text-slate-900">
                          {row.count} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-slate-800"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="font-semibold text-slate-900">Produk terlaris</h2>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 text-left text-slate-500">
                      <th className="pb-2 font-medium">Produk</th>
                      <th className="pb-2 font-medium">Qty</th>
                      <th className="pb-2 font-medium">Nilai</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.topProducts.map((p) => (
                      <tr key={p.key} className="border-b border-slate-50 last:border-0">
                        <td className="py-2 pr-2 text-slate-800">{p.name}</td>
                        <td className="py-2 text-slate-700">{p.qty}</td>
                        <td className="py-2 font-medium text-slate-900">{formatCurrencyId(p.revenue)}</td>
                      </tr>
                    ))}
                    {report.topProducts.length === 0 && (
                      <tr>
                        <td colSpan={3} className="py-4 text-slate-500">
                          Belum ada penjualan lunas pada periode ini.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-slate-600">
                Butuh detail per pesanan? Kelola status, pembayaran, dan pengiriman di modul Pesanan.
              </p>
              <Link
                href="/admin/orders"
                className="inline-flex rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
              >
                Buka Pesanan
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
