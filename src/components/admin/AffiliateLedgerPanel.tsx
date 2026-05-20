"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { pb, pocketBaseAuthorizationHeader } from "@/lib/pocketbase"
import { AFFILIATE_COLLECTIONS, fetchCurrentPayoutTerms } from "@/lib/affiliate"
import {
  confirmEligibleAffiliateCommissions,
  type CommissionLedgerRow,
  type CommissionLedgerStatus,
} from "@/lib/affiliateCommissions"
import { fetchAllOrdersWithAffiliateAttribution, isReferredOrderPaid } from "@/lib/affiliateOrderFetch"
import { formatPayoutBankLine, resolveAffiliatePayoutBank } from "@/lib/affiliatePayoutBank"
import { recordAffiliatePayoutBatch } from "@/lib/affiliatePayouts"
import type { AffiliateProfile } from "@/lib/affiliate"
import { createUserNotification } from "@/lib/notifications"

const STATUS_OPTIONS: CommissionLedgerStatus[] = ["pending", "confirmed", "paid", "cancelled"]

const statusBadge = (s: CommissionLedgerStatus | undefined) => {
  const v = s || "pending"
  const map: Record<CommissionLedgerStatus, string> = {
    pending: "bg-amber-100 text-amber-800",
    confirmed: "bg-sky-100 text-sky-800",
    paid: "bg-emerald-100 text-emerald-800",
    cancelled: "bg-slate-100 text-slate-600",
  }
  return map[v]
}

type Props = {
  onError?: (msg: string) => void
}

export default function AffiliateLedgerPanel({ onError }: Props) {
  const [rows, setRows] = useState<CommissionLedgerRow[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [filter, setFilter] = useState<CommissionLedgerStatus | "all">("all")
  const [minPayout, setMinPayout] = useState(100000)
  const [syncHint, setSyncHint] = useState<{
    referredOrders: number
    paidOrders: number
    ordersInLedger: number
    missingLedger: number
  } | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [list, terms, referredOrders] = await Promise.all([
        pb.collection(AFFILIATE_COLLECTIONS.ledger).getFullList<CommissionLedgerRow>({
          expand: "affiliate,order,product",
          sort: "-created",
        }),
        fetchCurrentPayoutTerms(),
        fetchAllOrdersWithAffiliateAttribution(pb).catch(() => []),
      ])
      setRows(list)
      setMinPayout(Number(terms?.min_payout) || 100000)

      const paidOrders = referredOrders.filter((o) => isReferredOrderPaid(o))
      const ledgerOrderIds = new Set(
        list.map((r) => r.order).filter((id): id is string => Boolean(id))
      )
      const missingLedger = paidOrders.filter((o) => !ledgerOrderIds.has(o.id)).length
      setSyncHint({
        referredOrders: referredOrders.length,
        paidOrders: paidOrders.length,
        ordersInLedger: ledgerOrderIds.size,
        missingLedger,
      })
    } catch (err) {
      onError?.((err as { message?: string })?.message || "Gagal memuat ledger")
      setRows([])
      setSyncHint(null)
    } finally {
      setLoading(false)
    }
  }, [onError])

  useEffect(() => {
    void load()
  }, [load])

  const filtered = useMemo(() => {
    if (filter === "all") return rows
    return rows.filter((r) => (r.status || "pending") === filter)
  }, [rows, filter])

  const totals = useMemo(() => {
    const sum = (status?: CommissionLedgerStatus) =>
      rows
        .filter((r) => !status || (r.status || "pending") === status)
        .reduce((a, r) => a + (Number(r.commission_amount) || 0), 0)
    return {
      pending: sum("pending"),
      confirmed: sum("confirmed"),
      paid: sum("paid"),
    }
  }, [rows])

  const updateStatus = async (id: string, status: CommissionLedgerStatus) => {
    setBusy(true)
    try {
      const patch: Record<string, unknown> = { status }
      if (status === "confirmed") patch.confirmed_at = new Date().toISOString()
      if (status === "paid") patch.paid_at = new Date().toISOString()
      await pb.collection(AFFILIATE_COLLECTIONS.ledger).update(id, patch)
      await load()
    } catch (err) {
      alert((err as { message?: string })?.message || "Gagal update")
    } finally {
      setBusy(false)
    }
  }

  const runSyncAll = async () => {
    const auth = pocketBaseAuthorizationHeader()
    if (!auth) {
      alert("Sesi admin tidak valid. Silakan login ulang.")
      return
    }
    setBusy(true)
    try {
      const res = await fetch("/api/admin/affiliate/sync-all-commissions", {
        method: "POST",
        headers: { Authorization: auth },
      })
      const data = (await res.json()) as {
        error?: string
        scanned?: number
        attached?: number
        ordersRecorded?: number
        ledgerRowsCreated?: number
        alreadyRecorded?: number
        skippedNotPaid?: number
        issues?: { orderId: string; orderNumber?: string; reason: string }[]
      }
      if (!res.ok) throw new Error(data.error || "Gagal sinkron")

      const issueLines = (data.issues || [])
        .slice(0, 5)
        .map((i) => `${i.orderNumber || i.orderId.slice(0, 8)}: ${i.reason}`)
        .join("\n")

      alert(
        [
          `Pesanan referral dipindai: ${data.scanned ?? 0}`,
          `Profil affiliate dilampirkan: ${data.attached ?? 0}`,
          `Komisi baru: ${data.ledgerRowsCreated ?? 0} baris (${data.ordersRecorded ?? 0} pesanan)`,
          `Sudah tercatat sebelumnya: ${data.alreadyRecorded ?? 0}`,
          `Belum lunas (dilewati): ${data.skippedNotPaid ?? 0}`,
          issueLines ? `\nPerlu perhatian:\n${issueLines}` : "",
        ]
          .filter(Boolean)
          .join("\n")
      )
      await load()
    } catch (err) {
      alert((err as { message?: string })?.message || "Gagal sinkron")
    } finally {
      setBusy(false)
    }
  }

  const runAutoConfirm = async () => {
    setBusy(true)
    try {
      const { updated, holdDays } = await confirmEligibleAffiliateCommissions(pb)
      alert(`${updated} komisi dikonfirmasi (hold ${holdDays} hari selesai).`)
      await load()
    } catch (err) {
      alert((err as { message?: string })?.message || "Gagal konfirmasi")
    } finally {
      setBusy(false)
    }
  }

  const markConfirmedAsPaid = async (affiliateId: string) => {
    const confirmed = rows.filter(
      (r) => r.affiliate === affiliateId && (r.status || "pending") === "confirmed"
    )
    const total = confirmed.reduce((a, r) => a + (Number(r.commission_amount) || 0), 0)
    if (total < minPayout) {
      alert(
        `Total terkonfirmasi Rp ${total.toLocaleString("id-ID")} belum mencapai minimum Rp ${minPayout.toLocaleString("id-ID")}`
      )
      return
    }
    if (!window.confirm(`Cairkan ${confirmed.length} baris (Rp ${total.toLocaleString("id-ID")})?`)) return
    setBusy(true)
    try {
      const payout = await recordAffiliatePayoutBatch(pb, {
        affiliateProfileId: affiliateId,
        rows: confirmed,
      })
      let userId = rows.find((r) => r.affiliate === affiliateId)?.expand?.affiliate?.user
      if (!userId) {
        try {
          const prof = await pb.collection(AFFILIATE_COLLECTIONS.profiles).getOne<{ user?: string }>(
            affiliateId,
            { fields: "user" }
          )
          userId = prof.user
        } catch {
          /* ignore */
        }
      }
      if (userId) {
        await createUserNotification({
          user_id: userId,
          title: "Komisi dicairkan",
          message: `Admin telah mencairkan komisi Rp ${(Number(payout.amount) || 0).toLocaleString("id-ID")} (${confirmed.length} transaksi).`,
          type: "info",
          link: "/affiliate?tab=history",
        })
      }
      await load()
    } catch (err) {
      alert((err as { message?: string })?.message || "Gagal pencairan")
    } finally {
      setBusy(false)
    }
  }

  const affiliatePayoutGroups = useMemo(() => {
    const map = new Map<
      string,
      { name: string; bankLine: string; confirmedTotal: number; count: number }
    >()
    for (const r of rows) {
      if ((r.status || "pending") !== "confirmed" || !r.affiliate) continue
      const id = r.affiliate
      const aff = r.expand?.affiliate as AffiliateProfile | undefined
      const cur = map.get(id) || {
        name: aff?.display_name || aff?.referral_code || id,
        bankLine: formatPayoutBankLine(resolveAffiliatePayoutBank(null, aff)),
        confirmedTotal: 0,
        count: 0,
      }
      cur.confirmedTotal += Number(r.commission_amount) || 0
      cur.count += 1
      map.set(id, cur)
    }
    return [...map.entries()].filter(([, v]) => v.confirmedTotal >= minPayout)
  }, [rows, minPayout])

  if (loading) return <p className="text-sm text-slate-500">Memuat ledger komisi...</p>

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-xs text-amber-700">Menunggu (pending)</p>
          <p className="text-lg font-bold text-amber-900">Rp {totals.pending.toLocaleString("id-ID")}</p>
        </div>
        <div className="rounded-xl border border-sky-200 bg-sky-50 p-4">
          <p className="text-xs text-sky-700">Siap cair (confirmed)</p>
          <p className="text-lg font-bold text-sky-900">Rp {totals.confirmed.toLocaleString("id-ID")}</p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <p className="text-xs text-emerald-700">Sudah dicairkan</p>
          <p className="text-lg font-bold text-emerald-900">Rp {totals.paid.toLocaleString("id-ID")}</p>
        </div>
      </div>

      {syncHint && syncHint.missingLedger > 0 ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p className="font-semibold">Kemungkinan belum tersinkron</p>
          <p className="mt-1 text-amber-800">
            Ada <strong>{syncHint.paidOrders}</strong> pesanan referral sudah dibayar, tetapi hanya{" "}
            <strong>{syncHint.ordersInLedger}</strong> yang punya baris komisi di ledger.{" "}
            <strong>{syncHint.missingLedger}</strong> pesanan lunas belum tercatat — klik{" "}
            <em>Sinkron semua komisi</em> atau periksa produk dipublikasi & affiliate sudah ambil link.
          </p>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void runSyncAll()}
          className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
        >
          Sinkron semua komisi
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void runAutoConfirm()}
          className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
        >
          Konfirmasi otomatis (hold selesai)
        </button>
        {(["all", ...STATUS_OPTIONS] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setFilter(s)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
              filter === s ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600"
            }`}
          >
            {s === "all" ? "Semua" : s}
          </button>
        ))}
      </div>

      {affiliatePayoutGroups.length > 0 ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
          <p className="text-sm font-semibold text-emerald-900">Siap transfer (min. pencairan terpenuhi)</p>
          <ul className="mt-2 space-y-2">
            {affiliatePayoutGroups.map(([affiliateId, g]) => (
              <li key={affiliateId} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="min-w-0">
                  <span className="font-medium">{g.name}</span>
                  {g.bankLine ? (
                    <span className="mt-0.5 block font-mono text-xs text-emerald-800">{g.bankLine}</span>
                  ) : (
                    <span className="mt-0.5 block text-xs text-amber-700">Rekening belum diisi</span>
                  )}
                  <span className="mt-1 block text-slate-600">
                    {g.count} baris · Rp {g.confirmedTotal.toLocaleString("id-ID")}
                  </span>
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void markConfirmedAsPaid(affiliateId)}
                  className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                >
                  Tandai dicairkan
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {filtered.length === 0 ? (
        <p className="text-sm text-slate-500">Belum ada data komisi.</p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-3 py-3">Tanggal</th>
                <th className="px-3 py-3">Affiliate</th>
                <th className="px-3 py-3">Order</th>
                <th className="px-3 py-3">Produk</th>
                <th className="px-3 py-3">Komisi</th>
                <th className="px-3 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => {
                const aff = row.expand?.affiliate
                const ord = row.expand?.order
                const prod = row.expand?.product
                const st = (row.status || "pending") as CommissionLedgerStatus
                return (
                  <tr key={row.id} className="border-b border-slate-50">
                    <td className="px-3 py-2 text-slate-600">
                      {row.created ? new Date(row.created).toLocaleDateString("id-ID") : "-"}
                    </td>
                    <td className="px-3 py-2">
                      <span className="font-medium">{aff?.display_name || aff?.referral_code || "-"}</span>
                    </td>
                    <td className="px-3 py-2">
                      {ord?.id ? (
                        <Link href="/admin/orders" className="text-sky-700 underline">
                          {ord.order_number || ord.id.slice(0, 8)}
                        </Link>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td className="px-3 py-2 text-slate-700">
                      {prod?.name_id || prod?.name_en || row.product?.slice(0, 8) || "-"}
                    </td>
                    <td className="px-3 py-2 font-semibold text-emerald-700">
                      Rp {(Number(row.commission_amount) || 0).toLocaleString("id-ID")}
                    </td>
                    <td className="px-3 py-2">
                      <select
                        value={st}
                        disabled={busy}
                        onChange={(e) =>
                          void updateStatus(row.id, e.target.value as CommissionLedgerStatus)
                        }
                        className={`rounded-lg border-0 px-2 py-1 text-xs font-semibold ${statusBadge(st)}`}
                      >
                        {STATUS_OPTIONS.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
