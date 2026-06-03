"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { pb } from "@/lib/pocketbase"
import { adminFetch } from "@/lib/adminFetch"
import { B2B_COLLECTIONS, type B2bApplication, type B2bProfile, type B2bTier } from "@/lib/b2b"
import { approveB2bApplication, rejectB2bApplication } from "@/lib/b2bApprove"

type Tab = "applications" | "partners" | "tiers" | "pricing"

type ProductLite = { id: string; name_id?: string; stock?: number; b2b_stock_min?: number; show_in_b2b_catalog?: boolean }

type PriceRow = { id?: string; product: string; tier: string; price: number }

function getPbError(err: unknown) {
  const e = err as { message?: string; data?: Record<string, { message?: string }> }
  return e?.message || "Error"
}

/** Tampilan Rupiah Indonesia: 100000 → "100.000" */
function formatIdNumber(value: number) {
  const num = Math.max(0, Number(value) || 0)
  if (num <= 0) return ""
  return num.toLocaleString("id-ID")
}

/** Parse input "100.000" atau "100000" → 100000 */
function parseIdNumber(raw: string) {
  const digitsOnly = String(raw || "").replace(/[^\d]/g, "")
  return Math.max(0, Number(digitsOnly || "0"))
}

export default function AdminB2bPage() {
  const [tab, setTab] = useState<Tab>("applications")
  const [loading, setLoading] = useState(true)
  const [applications, setApplications] = useState<B2bApplication[]>([])
  const [profiles, setProfiles] = useState<B2bProfile[]>([])
  const [tiers, setTiers] = useState<B2bTier[]>([])
  const [products, setProducts] = useState<ProductLite[]>([])
  const [prices, setPrices] = useState<PriceRow[]>([])
  /** productId → tierId → harga tampilan (mis. "100.000") */
  const [priceMatrix, setPriceMatrix] = useState<Record<string, Record<string, string>>>({})
  const [approveTierByApp, setApproveTierByApp] = useState<Record<string, string>>({})
  const [needsSetup, setNeedsSetup] = useState(false)
  const [setupLoading, setSetupLoading] = useState(false)

  const loadAll = useCallback(async () => {
    setLoading(true)
    setNeedsSetup(false)
    try {
      const res = await adminFetch("/api/admin/b2b/data")
      if (res.status === 404) {
        setNeedsSetup(true)
        setApplications([])
        setProfiles([])
        setTiers([])
        setProducts([])
        setPrices([])
        return
      }
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string }
        throw new Error(errBody.error || `Gagal memuat data B2B (${res.status})`)
      }
      const data = (await res.json()) as {
        applications?: B2bApplication[]
        profiles?: B2bProfile[]
        tiers?: B2bTier[]
        products?: ProductLite[]
        prices?: PriceRow[]
      }
      const trs = data.tiers || []
      setApplications(data.applications || [])
      setProfiles(data.profiles || [])
      setTiers(trs)
      setProducts(data.products || [])
      setPrices(data.prices || [])
    } catch (err) {
      alert(getPbError(err))
    } finally {
      setLoading(false)
    }
  }, [])

  const runSetup = async () => {
    setSetupLoading(true)
    try {
      // Memakai superuser dari .env.local (POCKETBASE_ADMIN_*), cukup untuk membuat koleksi.
      const res = await fetch("/api/setup/b2b-collections", { method: "POST" })
      const data = (await res.json()) as {
        ok?: boolean
        error?: string
        results?: Record<string, string>
      }
      if (!res.ok || data.ok === false) {
        alert(
          data.error ||
            (data.results ? JSON.stringify(data.results, null, 2) : "Setup gagal"),
        )
        return
      }
      alert(
        "Setup B2B selesai.\n\n" +
          JSON.stringify(data.results || {}, null, 2) +
          "\n\nTier default (Bronze/Silver/Gold) dibuat jika koleksi masih kosong.",
      )
      setNeedsSetup(false)
      await loadAll()
    } catch (err) {
      alert(getPbError(err))
    } finally {
      setSetupLoading(false)
    }
  }

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  const pendingApps = useMemo(
    () => applications.filter((a) => a.status === "pending"),
    [applications],
  )

  const tierMap = useMemo(() => new Map(tiers.map((t) => [t.id, t])), [tiers])

  const handleApprove = async (app: B2bApplication) => {
    const tierId = approveTierByApp[app.id] || tiers[0]?.id
    if (!tierId) {
      alert("Buat tier dulu di tab Tier")
      return
    }
    try {
      await approveB2bApplication(pb, app, tierId)
      await loadAll()
      alert("Mitra disetujui")
    } catch (err) {
      alert(getPbError(err))
    }
  }

  const handleReject = async (app: B2bApplication) => {
    const note = window.prompt("Alasan penolakan (opsional):") || ""
    try {
      await rejectB2bApplication(pb, app.id, note)
      await loadAll()
    } catch (err) {
      alert(getPbError(err))
    }
  }

  const saveTier = async (tier?: B2bTier) => {
    const name = window.prompt("Nama tier:", tier?.name || "")?.trim()
    if (!name) return
    try {
      const res = tier?.id
        ? await adminFetch("/api/admin/b2b/tiers", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: tier.id, name }),
          })
        : await adminFetch("/api/admin/b2b/tiers", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name, sort_order: tiers.length + 1 }),
          })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) {
        alert(data.error || (res.status === 404 ? "Jalankan Setup koleksi B2B dulu." : "Gagal menyimpan tier"))
        if (res.status === 404) setNeedsSetup(true)
        return
      }
      await loadAll()
    } catch (err) {
      alert(getPbError(err))
    }
  }

  const initPriceMatrix = useCallback(() => {
    const matrix: Record<string, Record<string, string>> = {}
    for (const p of products) {
      const row: Record<string, string> = {}
      for (const t of tiers) {
        const existing = prices.find((x) => x.product === p.id && x.tier === t.id)
        row[t.id] = existing?.price ? formatIdNumber(Number(existing.price)) : ""
      }
      matrix[p.id] = row
    }
    setPriceMatrix(matrix)
  }, [products, tiers, prices])

  useEffect(() => {
    if (tab === "pricing" && tiers.length > 0 && products.length > 0) initPriceMatrix()
  }, [tab, tiers, products, prices, initPriceMatrix])

  const setPriceCell = (productId: string, tierId: string, raw: string) => {
    const parsed = parseIdNumber(raw)
    setPriceMatrix((m) => ({
      ...m,
      [productId]: {
        ...(m[productId] || {}),
        [tierId]: parsed > 0 ? formatIdNumber(parsed) : "",
      },
    }))
  }

  const savePricing = async () => {
    if (tiers.length === 0) {
      alert("Buat tier dulu di tab Tier")
      return
    }
    setLoading(true)
    try {
      for (const p of products) {
        for (const t of tiers) {
          const raw = priceMatrix[p.id]?.[t.id]?.trim() ?? ""
          const num = raw ? parseIdNumber(raw) : 0
          const existing = prices.find((x) => x.product === p.id && x.tier === t.id)
          if (!raw || num <= 0) {
            if (existing?.id) await pb.collection(B2B_COLLECTIONS.prices).delete(existing.id)
            continue
          }
          if (existing?.id) {
            await pb.collection(B2B_COLLECTIONS.prices).update(existing.id, { price: num, is_active: true })
          } else {
            await pb.collection(B2B_COLLECTIONS.prices).create({
              product: p.id,
              tier: t.id,
              price: num,
              is_active: true,
            })
          }
        }
      }
      await loadAll()
      alert("Harga B2B semua tier disimpan")
    } catch (err) {
      alert(getPbError(err))
    } finally {
      setLoading(false)
    }
  }

  const saveProductB2bSettings = async (productId: string, min: number, show: boolean) => {
    try {
      await pb.collection("products").update(productId, {
        b2b_stock_min: min,
        show_in_b2b_catalog: show,
      })
    } catch (err) {
      alert(getPbError(err))
    }
  }

  if (loading && applications.length === 0) {
    return <div className="p-10 text-sm text-gray-500">Memuat…</div>
  }

  const tabs: { id: Tab; label: string }[] = [
    {
      id: "applications",
      label: pendingApps.length ? `Pengajuan (${pendingApps.length})` : "Pengajuan",
    },
    { id: "partners", label: `Mitra aktif (${profiles.filter((p) => p.status === "active").length})` },
    { id: "tiers", label: "Tier" },
    { id: "pricing", label: "Harga per tier" },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Mitra B2B</h1>
          <p className="mt-1 text-sm text-slate-500">
            Satu sumber produk · harga per tier · transaksi di luar web · terpisah dari Affiliate
          </p>
        </div>
        <button
          type="button"
          disabled={setupLoading}
          onClick={() => void runSetup()}
          className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-60"
        >
          {setupLoading ? "Menyiapkan…" : "Setup koleksi B2B"}
        </button>
      </div>

      {needsSetup && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p className="font-semibold">Koleksi B2B belum ada di PocketBase</p>
          <p className="mt-1 text-amber-800">
            Klik <strong>Setup koleksi B2B</strong> di kanan atas sekali saja. Butuh{" "}
            <code className="text-xs">POCKETBASE_ADMIN_EMAIL</code> /{" "}
            <code className="text-xs">PASSWORD</code> superuser di <code className="text-xs">.env.local</code>
            , lalu restart <code className="text-xs">npm run dev</code> jika baru mengubah env.
          </p>
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              tab === t.id ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "applications" && (
        <div className="space-y-3">
          {applications.length === 0 ? (
            <p className="text-sm text-slate-500">Belum ada pengajuan.</p>
          ) : (
            applications.map((app) => (
              <div key={app.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-900">{app.company_name}</p>
                    <p className="text-sm text-slate-600">
                      {app.expand?.user?.email || app.user} · {app.phone}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {app.city} · {app.business_type || "—"}
                      {app.npwp ? ` · NPWP: ${app.npwp}` : ""}
                      {app.ktp_number ? ` · KTP: ${app.ktp_number}` : ""}
                    </p>
                    <span
                      className={`mt-2 inline-block rounded px-2 py-0.5 text-xs font-medium ${
                        app.status === "pending"
                          ? "bg-amber-100 text-amber-800"
                          : app.status === "approved"
                            ? "bg-green-100 text-green-800"
                            : "bg-red-100 text-red-800"
                      }`}
                    >
                      {app.status}
                    </span>
                  </div>
                  {app.status === "pending" && (
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <select
                        className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                        value={approveTierByApp[app.id] || tiers[0]?.id || ""}
                        onChange={(e) =>
                          setApproveTierByApp((s) => ({ ...s, [app.id]: e.target.value }))
                        }
                      >
                        {tiers.map((t) => (
                          <option key={t.id} value={t.id}>
                            Tier: {t.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => handleApprove(app)}
                        className="rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white"
                      >
                        Setujui
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReject(app)}
                        className="rounded-lg border border-red-200 px-4 py-2 text-sm text-red-700"
                      >
                        Tolak
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === "partners" && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-slate-50 text-left text-xs uppercase text-slate-500">
                <th className="p-3">Perusahaan</th>
                <th className="p-3">Tier</th>
                <th className="p-3">Status</th>
                <th className="p-3">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {profiles.map((p) => (
                <tr key={p.id} className="border-b border-slate-100">
                  <td className="p-3">{p.company_name}</td>
                  <td className="p-3">{tierMap.get(p.tier)?.name || p.tier}</td>
                  <td className="p-3">{p.status}</td>
                  <td className="p-3">
                    {p.status === "active" ? (
                      <button
                        type="button"
                        className="text-xs text-red-600"
                        onClick={async () => {
                          if (!confirm("Suspend mitra?")) return
                          await pb.collection(B2B_COLLECTIONS.profiles).update(p.id, { status: "suspended" })
                          await loadAll()
                        }}
                      >
                        Suspend
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="text-xs text-green-700"
                        onClick={async () => {
                          await pb.collection(B2B_COLLECTIONS.profiles).update(p.id, { status: "active" })
                          await loadAll()
                        }}
                      >
                        Aktifkan
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "tiers" && (
        <div className="space-y-4">
          <button
            type="button"
            disabled={needsSetup}
            onClick={() => saveTier()}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            + Tier baru
          </button>
          {tiers.length === 0 && !needsSetup && (
            <p className="text-sm text-slate-500">Belum ada tier. Klik «+ Tier baru» atau jalankan setup untuk tier default.</p>
          )}
          <ul className="space-y-2">
            {tiers.map((t) => (
              <li
                key={t.id}
                className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-3"
              >
                <span className="font-medium">{t.name}</span>
                <span className="text-xs text-slate-500">{t.slug}</span>
                <button type="button" className="text-xs text-slate-600" onClick={() => saveTier(t)}>
                  Edit nama
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {tab === "pricing" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-600">
              Setiap <strong>kolom tier</strong> punya harga sendiri. Mitra Bronze hanya lihat kolom Bronze di
              katalog, Silver lihat Silver, dst.
            </p>
            <button
              type="button"
              onClick={savePricing}
              disabled={tiers.length === 0}
              className="shrink-0 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              Simpan semua tier
            </button>
          </div>
          {tiers.length === 0 ? (
            <p className="text-sm text-amber-700">Belum ada tier — buat di tab Tier terlebih dahulu.</p>
          ) : null}
          <p className="text-xs text-slate-500">
            Format Rupiah: <span className="font-medium text-slate-700">100.000</span>. Kosongkan sel tier =
            produk tidak muncul di katalog tier itu. Stok min & katalog B2B berlaku untuk semua tier.
          </p>
          <div className="max-h-[60vh] overflow-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="sticky top-0 z-10 bg-slate-50">
                <tr className="text-left text-xs uppercase text-slate-500">
                  <th className="sticky left-0 z-20 min-w-[200px] bg-slate-50 p-3">Produk</th>
                  {tiers.map((t) => (
                    <th key={t.id} className="min-w-[7.5rem] p-3 text-center">
                      <span className="block font-semibold text-slate-800">{t.name}</span>
                      <span className="font-normal normal-case text-slate-400">Harga B2B</span>
                    </th>
                  ))}
                  <th className="p-3">Stok min</th>
                  <th className="p-3">Katalog B2B</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id} className="border-t border-slate-100">
                    <td className="sticky left-0 z-10 max-w-[220px] bg-white p-3 font-medium">{p.name_id}</td>
                    {tiers.map((t) => (
                      <td key={t.id} className="p-2 text-center">
                        <input
                          type="text"
                          inputMode="numeric"
                          className="mx-auto w-full max-w-[7rem] rounded border border-slate-200 px-2 py-1 text-center text-sm tabular-nums"
                          value={priceMatrix[p.id]?.[t.id] ?? ""}
                          onChange={(e) => setPriceCell(p.id, t.id, e.target.value)}
                          placeholder="—"
                          aria-label={`Harga ${t.name} — ${p.name_id}`}
                        />
                      </td>
                    ))}
                    <td className="p-3">
                      <input
                        type="number"
                        className="w-20 rounded border border-slate-200 px-2 py-1 text-sm"
                        defaultValue={p.b2b_stock_min ?? 0}
                        onBlur={(e) =>
                          saveProductB2bSettings(
                            p.id,
                            Number(e.target.value) || 0,
                            p.show_in_b2b_catalog !== false,
                          )
                        }
                      />
                    </td>
                    <td className="p-3">
                      <input
                        type="checkbox"
                        defaultChecked={p.show_in_b2b_catalog !== false}
                        onChange={(e) =>
                          saveProductB2bSettings(p.id, p.b2b_stock_min ?? 0, e.target.checked)
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
