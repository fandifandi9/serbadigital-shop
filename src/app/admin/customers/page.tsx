"use client"

import { Fragment, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { pb } from "@/lib/pocketbase"
import { formatCurrencyId } from "@/lib/formatCurrency"
import {
  buildCustomerStatsMap,
  buildRecentOrdersByUser,
  enrichCustomerList,
  formatShortDate,
  mergeCustomersWithStats,
  roleLabelId,
  type AdminCustomerOrderRow,
  type AdminCustomerUser,
  type CustomerWithStats,
  type UserAddressHint,
} from "@/lib/adminCustomers"
import { USER_ADDRESSES_COLLECTION } from "@/lib/userAddresses"
import { ChevronDown, ChevronUp, ExternalLink, Search } from "lucide-react"

type RoleFilter = "all" | "customer" | "affiliate" | "reseller"

function pickOrderContact(o: AdminCustomerOrderRow): string {
  const parts = [
    o.name?.trim(),
    o.email?.trim(),
    o.phone?.trim(),
  ].filter(Boolean)
  return parts.length > 0 ? parts.join(" · ") : "—"
}

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState<CustomerWithStats[]>([])
  const [ordersByUser, setOrdersByUser] = useState<Record<string, AdminCustomerOrderRow[]>>({})
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("all")
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [loadHint, setLoadHint] = useState<string | null>(null)

  useEffect(() => {
    const loadClientFallback = async () => {
      const [users, orders, addresses] = await Promise.all([
        pb.collection("users").getFullList<AdminCustomerUser>({
          sort: "-created",
        }),
        pb.collection("orders").getFullList<AdminCustomerOrderRow>({
          sort: "-created",
          fields:
            "id,user_id,order_number,name,email,phone,total,grand_total,status,payment_status,created",
        }),
        pb
          .collection(USER_ADDRESSES_COLLECTION)
          .getFullList<UserAddressHint>({
            sort: "-is_default,-created",
            fields: "user_id,recipient_name,phone,email,city,is_default",
          })
          .catch(() => [] as UserAddressHint[]),
      ])

      const storefront = (users || []).filter((u) => String(u.role || "").toLowerCase() !== "admin")
      const enriched = enrichCustomerList(storefront, orders || [], addresses || [])
      const statsMap = buildCustomerStatsMap(orders || [])
      setCustomers(mergeCustomersWithStats(enriched, statsMap))
      setOrdersByUser(buildRecentOrdersByUser(orders || []))
    }

    const load = async () => {
      setLoading(true)
      setLoadHint(null)
      try {
        const token = pb.authStore.token
        if (token) {
          const res = await fetch("/api/admin/customers", {
            headers: { Authorization: `Bearer ${token}` },
            cache: "no-store",
          })
          if (res.ok) {
            const data = (await res.json()) as {
              customers?: CustomerWithStats[]
              ordersByUser?: Record<string, AdminCustomerOrderRow[]>
            }
            setCustomers(data.customers || [])
            setOrdersByUser(data.ordersByUser || {})
            return
          }
          if (res.status === 500) {
            const body = (await res.json().catch(() => ({}))) as { error?: string }
            setLoadHint(
              body.error ||
                "API admin membutuhkan POCKETBASE_ADMIN_EMAIL/PASSWORD di server. Memuat dengan data terbatas…",
            )
          }
        }

        await loadClientFallback()
      } catch (err) {
        console.error("LOAD CUSTOMERS ERROR:", err)
        setCustomers([])
        setOrdersByUser({})
        setLoadHint("Gagal memuat daftar pelanggan.")
      } finally {
        setLoading(false)
      }
    }

    void load()
  }, [])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return customers
      .filter((c) => {
        if (roleFilter === "all") return true
        return String(c.role || "").toLowerCase() === roleFilter
      })
      .filter((c) => {
        if (!q) return true
        return (
          String(c.name || "").toLowerCase().includes(q) ||
          String(c.email || "").toLowerCase().includes(q) ||
          String(c.phone || "").toLowerCase().includes(q) ||
          c.id.toLowerCase().includes(q)
        )
      })
  }, [customers, search, roleFilter])

  const summary = useMemo(() => {
    const withOrders = customers.filter((c) => c.orderCount > 0).length
    const totalSpent = customers.reduce((acc, c) => acc + c.totalSpent, 0)
    return { total: customers.length, withOrders, totalSpent }
  }, [customers])

  const toggleExpand = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id))
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white px-6 py-5 shadow-sm">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500">Pelanggan</p>
        <h1 className="mt-1 text-2xl font-semibold text-slate-900">Daftar pelanggan & akun toko</h1>
        <p className="mt-1 text-sm text-slate-500">
          User terdaftar (pelanggan, reseller, affiliate) beserta ringkasan pesanan. Email & telepon
          disinkronkan dari akun, pesanan, dan buku alamat.
        </p>
        {loadHint && (
          <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">{loadHint}</p>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Total akun</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{summary.total}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Pernah pesan</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{summary.withOrders}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Total omzet (lunas)</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{formatCurrencyId(summary.totalSpent)}</p>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-md flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, email, telepon…"
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3 text-sm outline-none ring-slate-300 focus:ring-2"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {(
            [
              { value: "all", label: "Semua" },
              { value: "customer", label: "Pelanggan" },
              { value: "affiliate", label: "Affiliate" },
              { value: "reseller", label: "Reseller" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setRoleFilter(opt.value)}
              className={`rounded-xl px-3 py-2 text-sm font-medium transition ${
                roleFilter === opt.value ? "bg-slate-900 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-b border-slate-100 bg-slate-50 text-left text-slate-600">
              <tr>
                <th className="p-4 font-medium">Nama / Email</th>
                <th className="p-4 font-medium">Telepon</th>
                <th className="p-4 font-medium">Peran</th>
                <th className="p-4 font-medium">Pesanan</th>
                <th className="p-4 font-medium">Omzet lunas</th>
                <th className="p-4 font-medium">Terakhir pesan</th>
                <th className="w-24 p-4 font-medium">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && (
                <tr>
                  <td colSpan={7} className="p-6 text-slate-500">
                    Memuat data pelanggan…
                  </td>
                </tr>
              )}

              {!loading &&
                filtered.map((c) => {
                  const open = expandedId === c.id
                  const recent = ordersByUser[c.id] || []
                  return (
                    <Fragment key={c.id}>
                      <tr className="hover:bg-slate-50/80">
                        <td className="p-4">
                          <p className="font-medium text-slate-900">{c.name || "—"}</p>
                          <p className="text-xs text-slate-500">{c.email || "—"}</p>
                          {!c.email && !c.phone && c.orderCount > 0 && (
                            <p className="mt-0.5 text-[10px] text-amber-700">Kontak dari pesanan — buka detail</p>
                          )}
                        </td>
                        <td className="p-4 text-slate-700">{c.phone || "—"}</td>
                        <td className="p-4">
                          <span className="inline-flex rounded-lg bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700">
                            {roleLabelId(c.role)}
                          </span>
                        </td>
                        <td className="p-4">
                          <span className="font-medium">{c.orderCount}</span>
                          {c.paidOrderCount > 0 && (
                            <span className="ml-1 text-xs text-slate-500">({c.paidOrderCount} lunas)</span>
                          )}
                        </td>
                        <td className="p-4 font-medium text-slate-900">{formatCurrencyId(c.totalSpent)}</td>
                        <td className="p-4 text-slate-600">{formatShortDate(c.lastOrderAt)}</td>
                        <td className="p-4">
                          <button
                            type="button"
                            onClick={() => toggleExpand(c.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                            {open ? "Tutup" : "Buka"}
                          </button>
                        </td>
                      </tr>
                      {open && (
                        <tr className="bg-slate-50/50">
                          <td colSpan={7} className="px-4 pb-4 pt-0">
                            <div className="rounded-xl border border-slate-200 bg-white p-4">
                              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                <p className="text-sm font-semibold text-slate-800">Pesanan terbaru</p>
                                {c.email && (
                                  <Link
                                    href={`/admin/orders?search=${encodeURIComponent(c.email)}`}
                                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                                  >
                                    Lihat di Pesanan
                                    <ExternalLink size={12} />
                                  </Link>
                                )}
                              </div>
                              {recent.length === 0 ? (
                                <p className="text-sm text-slate-500">Belum ada pesanan terhubung ke akun ini.</p>
                              ) : (
                                <ul className="space-y-2 text-sm">
                                  {recent.map((o) => (
                                    <li
                                      key={o.id}
                                      className="border-b border-slate-100 pb-2 last:border-0 last:pb-0"
                                    >
                                      <div className="flex flex-wrap items-center justify-between gap-2">
                                        <span className="text-slate-700">
                                          {o.order_number || o.id.slice(0, 8)} · {formatShortDate(o.created)}
                                        </span>
                                        <span className="font-medium text-slate-900">
                                          {formatCurrencyId(o.total ?? o.grand_total)}
                                        </span>
                                      </div>
                                      <p className="mt-0.5 text-xs text-slate-500">
                                        {pickOrderContact(o)}
                                      </p>
                                      <p className="text-xs text-slate-400">
                                        {String(o.status || "—")} · {String(o.payment_status || "—")}
                                      </p>
                                    </li>
                                  ))}
                                </ul>
                              )}
                              <p className="mt-2 text-xs text-slate-400">Terdaftar: {formatShortDate(c.created)}</p>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}

              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-6 text-center text-slate-500">
                    Tidak ada pelanggan yang cocok dengan pencarian.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
