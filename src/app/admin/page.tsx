"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { pb } from "@/lib/pocketbase"
import { AFFILIATE_COLLECTIONS } from "@/lib/affiliate"
import { formatCurrencyId } from "@/lib/formatCurrency"
import {
  aggregateTopAffiliates,
  countOrdersByStatus,
  formatCompactRp,
  formatDashboardDate,
  ORDER_STATUS_UI,
  orderAmount,
  orderDisplayNumber,
  paymentLabel,
  statusUi,
  type DashboardOrder,
  type TopAffiliateRow,
} from "@/lib/adminDashboard"
import {
  ChevronRight,
  Package,
  ShoppingCart,
  Store,
  UserPlus,
  Users,
} from "lucide-react"

export default function AdminDashboardPage() {
  const [orders, setOrders] = useState<DashboardOrder[]>([])
  const [pendingAffiliate, setPendingAffiliate] = useState(0)
  const [pendingOrders, setPendingOrders] = useState(0)
  const [distributorPending, setDistributorPending] = useState(0)
  const [topAffiliates, setTopAffiliates] = useState<TopAffiliateRow[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      try {
        const [orderRows, appRows, commissionRows, profileRows] = await Promise.all([
          pb.collection("orders").getFullList<DashboardOrder>({
            sort: "-created",
            fields:
              "id,order_number,name,email,total,grand_total,status,payment_status,created",
          }),
          pb
            .collection(AFFILIATE_COLLECTIONS.applications)
            .getFullList<{ id: string; status?: string }>({ fields: "id,status" })
            .catch(() => []),
          pb
            .collection(AFFILIATE_COLLECTIONS.ledger)
            .getFullList<{ affiliate?: string; commission_amount?: number; status?: string }>({
              fields: "affiliate,commission_amount,status",
            })
            .catch(() => []),
          pb
            .collection(AFFILIATE_COLLECTIONS.profiles)
            .getFullList<{ id: string; display_name?: string; referral_code?: string }>({
              fields: "id,display_name,referral_code",
            })
            .catch(() => []),
        ])

        const list = orderRows || []
        setOrders(list)
        setPendingOrders(list.filter((o) => String(o.status || "").toLowerCase() === "pending").length)
        setPendingAffiliate(
          (appRows || []).filter((a) => String(a.status || "").toLowerCase() === "pending").length,
        )
        setTopAffiliates(aggregateTopAffiliates(commissionRows || [], profileRows || [], 5))

        try {
          const acts = await pb.collection("admin_activity_notifications").getFullList<{
            is_read?: boolean
            link?: string
          }>({ fields: "is_read,link" })
          setDistributorPending(
            (acts || []).filter(
              (a) =>
                !a.is_read &&
                String(a.link || "")
                  .toLowerCase()
                  .includes("distributor"),
            ).length,
          )
        } catch {
          setDistributorPending(0)
        }
      } catch (err) {
        console.error("LOAD DASHBOARD:", err)
        setOrders([])
      } finally {
        setLoading(false)
      }
    }

    void load()
  }, [])

  const statusCounts = useMemo(() => countOrdersByStatus(orders), [orders])
  const maxStatusCount = useMemo(
    () => Math.max(1, ...ORDER_STATUS_UI.map((s) => statusCounts[s.key] || 0)),
    [statusCounts],
  )
  const recentOrders = useMemo(() => orders.slice(0, 8), [orders])

  const actionItems = [
    {
      href: "/admin/orders?status=pending",
      count: pendingOrders,
      title: "Pesanan Baru",
      sub: "Perlu diproses & dikirim",
      icon: ShoppingCart,
      box: "bg-amber-50 text-amber-700",
    },
    {
      href: "/admin/affiliate",
      count: pendingAffiliate,
      title: "Pendaftaran Affiliate",
      sub: "Menunggu persetujuan",
      icon: Store,
      box: "bg-violet-50 text-violet-700",
    },
    {
      href: "/admin/distributor",
      count: distributorPending,
      title: "Pendaftaran Distributor",
      sub: "Menunggu persetujuan",
      icon: UserPlus,
      box: "bg-sky-50 text-sky-700",
    },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Dashboard</h1>
        <p className="mt-1 text-sm text-slate-500">Ringkasan operasional toko hari ini.</p>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900">Status Pesanan</h2>
          <ul className="mt-4 space-y-3">
            {ORDER_STATUS_UI.map((s) => {
              const count = statusCounts[s.key] || 0
              const pct = Math.round((count / maxStatusCount) * 100)
              return (
                <li key={s.key} className="flex items-center gap-3">
                  <span className={`size-2.5 shrink-0 rounded-full ${s.dot}`} />
                  <span className="w-24 shrink-0 text-sm text-slate-600">{s.label}</span>
                  <div className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <div className={`h-full rounded-full ${s.bar}`} style={{ width: `${pct}%` }} />
                  </div>
                  <span className="w-6 shrink-0 text-right text-sm font-semibold text-slate-900">{count}</span>
                </li>
              )
            })}
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900">Perlu Tindakan</h2>
          <ul className="mt-4 space-y-2">
            {actionItems.map((item) => {
              const Icon = item.icon
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="flex items-center gap-3 rounded-xl border border-slate-100 px-3 py-3 transition hover:border-slate-200 hover:bg-slate-50/80"
                  >
                    <span className={`inline-flex size-10 shrink-0 items-center justify-center rounded-xl ${item.box}`}>
                      <Icon size={18} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-slate-900">
                        {item.count} {item.title}
                      </span>
                      <span className="block text-xs text-slate-500">{item.sub}</span>
                    </span>
                    <ChevronRight size={16} className="shrink-0 text-slate-400" />
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900">Top Affiliate</h2>
          {loading ? (
            <p className="mt-4 text-sm text-slate-500">Memuat…</p>
          ) : topAffiliates.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">Belum ada komisi affiliate.</p>
          ) : (
            <ol className="mt-4 space-y-4">
              {topAffiliates.map((a, i) => (
                <li key={a.profileId} className="flex gap-3">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-600">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900">{a.name}</p>
                    <p className="truncate text-xs text-slate-500">{a.niche}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-bold text-emerald-600">{formatCompactRp(a.total)}</p>
                    <p className="text-[11px] text-slate-400">{a.referrals} komisi</p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="font-semibold text-slate-900">Pesanan Terbaru</h2>
          <Link href="/admin/orders" className="text-sm font-medium text-slate-600 hover:text-slate-900">
            Lihat Semua
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-slate-50/80 text-left text-slate-500">
              <tr>
                <th className="px-5 py-3 font-medium">No. Pesanan</th>
                <th className="px-5 py-3 font-medium">Pelanggan</th>
                <th className="px-5 py-3 font-medium">Total</th>
                <th className="px-5 py-3 font-medium">Pembayaran</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Tanggal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-500">
                    Memuat pesanan…
                  </td>
                </tr>
              )}
              {!loading &&
                recentOrders.map((o) => {
                  const pay = paymentLabel(o.payment_status)
                  const st = statusUi(o.status)
                  return (
                    <tr key={o.id} className="hover:bg-slate-50/50">
                      <td className="px-5 py-3.5 font-semibold text-slate-900">{orderDisplayNumber(o)}</td>
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-slate-900">{o.name || "—"}</p>
                        <p className="text-xs text-slate-500">{o.email || "—"}</p>
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-slate-900">
                        {formatCurrencyId(orderAmount(o))}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${pay.className}`}>
                          {pay.label}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${st.pill}`}>
                          {st.label}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">{formatDashboardDate(o.created)}</td>
                    </tr>
                  )
                })}
              {!loading && recentOrders.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-500">
                    Belum ada pesanan.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          href="/admin/products"
          className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:border-slate-300"
        >
          <span className="inline-flex rounded-xl bg-slate-100 p-2 text-slate-700">
            <Package size={18} />
          </span>
          <span className="text-sm font-medium text-slate-800">Kelola produk</span>
        </Link>
        <Link
          href="/admin/customers"
          className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:border-slate-300"
        >
          <span className="inline-flex rounded-xl bg-slate-100 p-2 text-slate-700">
            <Users size={18} />
          </span>
          <span className="text-sm font-medium text-slate-800">Pelanggan</span>
        </Link>
        <Link
          href="/admin/reports"
          className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:border-slate-300"
        >
          <span className="inline-flex rounded-xl bg-slate-100 p-2 text-slate-700">
            <ShoppingCart size={18} />
          </span>
          <span className="text-sm font-medium text-slate-800">Laporan penjualan</span>
        </Link>
        <Link
          href="/admin/shipping"
          className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:border-slate-300"
        >
          <span className="inline-flex rounded-xl bg-slate-100 p-2 text-slate-700">
            <Package size={18} />
          </span>
          <span className="text-sm font-medium text-slate-800">Ongkir</span>
        </Link>
      </div>
    </div>
  )
}
