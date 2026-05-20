"use client"

import { useMemo, useState } from "react"
import { Check, Loader2, Percent, Search, X } from "lucide-react"
import { pb } from "@/lib/pocketbase"
import { pbFile } from "@/lib/pbImage"
import {
  AFFILIATE_COLLECTIONS,
  type AffiliateCommissionRule,
  type CommissionType,
  formatCommissionLabel,
} from "@/lib/affiliate"

type ProductLite = {
  id: string
  name_id?: string
  name_en?: string
  price?: number
  image?: string[]
}

type FilterTab = "all" | "published" | "draft" | "unset"

type ModalState = {
  productIds: string[]
  commission_type: CommissionType
  commission_value: number
  is_active: boolean
}

function getPbError(err: unknown) {
  const e = err as { message?: string; data?: Record<string, { message?: string }> }
  const detail = Object.entries(e?.data || {})
    .map(([k, v]) => `${k}: ${v?.message}`)
    .join(" | ")
  return [e?.message, detail].filter(Boolean).join(" — ") || "Error"
}

function productLabel(p: ProductLite) {
  return p.name_id || p.name_en || p.id
}

type Props = {
  products: ProductLite[]
  rules: AffiliateCommissionRule[]
  saving: boolean
  setSaving: (v: boolean) => void
  onReload: () => Promise<void>
}

export default function AffiliateProductCommissionPanel({
  products,
  rules,
  saving,
  setSaving,
  onReload,
}: Props) {
  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState<FilterTab>("all")
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [modal, setModal] = useState<ModalState | null>(null)
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null)

  const ruleByProductId = useMemo(() => {
    const map = new Map<string, AffiliateCommissionRule>()
    for (const r of rules) {
      if (r.product) map.set(r.product, r)
    }
    return map
  }, [rules])

  const stats = useMemo(() => {
    let published = 0
    let unset = 0
    for (const p of products) {
      const rule = ruleByProductId.get(p.id)
      if (!rule) unset += 1
      else if (rule.is_active !== false) published += 1
    }
    return {
      total: products.length,
      published,
      unset,
      hidden: products.length - published - unset,
    }
  }, [products, ruleByProductId])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return products.filter((p) => {
      const name = productLabel(p).toLowerCase()
      if (q && !name.includes(q)) return false
      const rule = ruleByProductId.get(p.id)
      const published = rule?.is_active !== false
      if (filter === "published") return !!rule && published
      if (filter === "draft") return !!rule && !published
      if (filter === "unset") return !rule
      return true
    })
  }, [products, search, filter, ruleByProductId])

  const allFilteredSelected =
    filtered.length > 0 && filtered.every((p) => selected.has(p.id))

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      setSelected((prev) => {
        const next = new Set(prev)
        for (const p of filtered) next.delete(p.id)
        return next
      })
    } else {
      setSelected((prev) => {
        const next = new Set(prev)
        for (const p of filtered) next.add(p.id)
        return next
      })
    }
  }

  const openModal = (productIds: string[]) => {
    if (!productIds.length) return
    const firstRule = ruleByProductId.get(productIds[0])
    setModal({
      productIds,
      commission_type: (firstRule?.commission_type as CommissionType) || "percent",
      commission_value: Number(firstRule?.commission_value) || 10,
      is_active: firstRule ? firstRule.is_active !== false : true,
    })
  }

  const saveModal = async () => {
    if (!modal?.productIds.length) return
    setSaving(true)
    setMessage(null)
    try {
      for (const productId of modal.productIds) {
        const existing = ruleByProductId.get(productId)
        const payload = {
          product: productId,
          commission_type: modal.commission_type,
          commission_value: modal.commission_value,
          is_active: modal.is_active,
        }
        if (existing?.id) {
          await pb.collection(AFFILIATE_COLLECTIONS.rules).update(existing.id, payload)
        } else {
          await pb.collection(AFFILIATE_COLLECTIONS.rules).create(payload)
        }
      }
      setModal(null)
      setSelected(new Set())
      setMessage({
        type: "ok",
        text: `${modal.productIds.length} produk diperbarui.`,
      })
      await onReload()
    } catch (err) {
      setMessage({ type: "err", text: getPbError(err) })
    } finally {
      setSaving(false)
    }
  }

  const filterTabs: { id: FilterTab; label: string; count: number }[] = [
    { id: "all", label: "Semua", count: products.length },
    { id: "published", label: "Dipublikasikan", count: stats.published },
    { id: "draft", label: "Disembunyikan", count: stats.hidden },
    { id: "unset", label: "Belum diatur", count: stats.unset },
  ]

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard label="Produk aktif dijual" value={String(stats.total)} hint="Siap untuk program affiliate" />
        <SummaryCard
          label="Dipublikasikan"
          value={String(stats.published)}
          hint="Tampil di katalog affiliate aktif"
          accent="emerald"
        />
        <SummaryCard label="Belum diatur" value={String(stats.unset)} hint="Belum ada komisi" accent="amber" />
        <SummaryCard label="Disembunyikan" value={String(stats.hidden)} hint="Komisi ada, tidak dipublikasi" />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Publikasi & komisi produk</h2>
            <p className="mt-0.5 text-sm text-slate-500">
              Centang produk tunggal atau grup, lalu atur lewat popup. <strong>Aktif</strong> = publikasi ke
              affiliate yang statusnya aktif.
            </p>
          </div>
          <div className="relative min-w-[220px] flex-1 lg:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari produk…"
              className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-slate-400"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {filterTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id)}
              className={`rounded-xl px-3 py-1.5 text-sm font-medium transition ${
                filter === t.id
                  ? "bg-slate-900 text-white"
                  : "border border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              {t.label} ({t.count})
            </button>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-slate-300"
              checked={allFilteredSelected}
              onChange={toggleSelectAllFiltered}
            />
            Pilih semua ({filtered.length})
          </label>
          {selected.size > 0 ? (
            <>
              <span className="text-sm text-slate-500">{selected.size} dipilih</span>
              <button
                type="button"
                disabled={saving}
                onClick={() => openModal([...selected])}
                className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                Atur komisi (grup)
              </button>
              <button
                type="button"
                onClick={() => setSelected(new Set())}
                className="text-sm text-slate-500 underline"
              >
                Batal pilih
              </button>
            </>
          ) : null}
        </div>

        {message ? (
          <p
            className={`mt-3 rounded-xl px-3 py-2 text-sm ${
              message.type === "ok" ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"
            }`}
          >
            {message.text}
          </p>
        ) : null}
      </div>

      {filtered.length === 0 ? (
        <p className="rounded-2xl border border-slate-200 bg-white py-12 text-center text-sm text-slate-500">
          Tidak ada produk untuk filter ini.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {filtered.map((p) => {
            const rule = ruleByProductId.get(p.id)
            const published = rule?.is_active !== false
            const img = p.image?.[0] ? pbFile("products", p.id, p.image[0]) : ""
            const isSelected = selected.has(p.id)

            return (
              <article
                key={p.id}
                className={`relative flex flex-col overflow-hidden rounded-2xl border bg-white shadow-sm transition ${
                  isSelected ? "border-slate-900 ring-2 ring-slate-900/20" : "border-slate-200"
                }`}
              >
                <label className="absolute left-3 top-3 z-10 cursor-pointer">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-slate-300 bg-white shadow"
                    checked={isSelected}
                    onChange={() => toggleSelect(p.id)}
                  />
                </label>

                <div className="relative h-36 bg-slate-100">
                  {img ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={img} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-slate-400">
                      No image
                    </div>
                  )}
                  <span
                    className={`absolute right-3 top-3 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      !rule
                        ? "bg-amber-100 text-amber-800"
                        : published
                          ? "bg-emerald-600 text-white"
                          : "bg-slate-600 text-white"
                    }`}
                  >
                    {!rule ? "Belum" : published ? "Aktif" : "Off"}
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-4 pt-3">
                  <h3 className="pr-6 font-semibold text-slate-900 line-clamp-2">{productLabel(p)}</h3>
                  {p.price != null ? (
                    <p className="mt-1 text-xs text-slate-500">
                      Harga: Rp {Math.round(Number(p.price)).toLocaleString("id-ID")}
                    </p>
                  ) : null}
                  <p className="mt-2 text-sm font-medium text-emerald-700">
                    {rule
                      ? formatCommissionLabel(rule.commission_type, Number(rule.commission_value) || 0)
                      : "Komisi belum diatur"}
                  </p>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => openModal([p.id])}
                    className="mt-auto pt-4 text-sm font-semibold text-slate-800 underline hover:text-slate-950 disabled:opacity-50"
                  >
                    {rule ? "Ubah komisi" : "Atur & publikasikan"}
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}

      {modal ? (
        <CommissionModal
          count={modal.productIds.length}
          commission_type={modal.commission_type}
          commission_value={modal.commission_value}
          is_active={modal.is_active}
          saving={saving}
          onClose={() => setModal(null)}
          onChange={(patch) => setModal((m) => (m ? { ...m, ...patch } : m))}
          onSave={() => void saveModal()}
        />
      ) : null}
    </div>
  )
}

function SummaryCard({
  label,
  value,
  hint,
  accent,
}: {
  label: string
  value: string
  hint: string
  accent?: "emerald" | "amber"
}) {
  const accentClass =
    accent === "emerald"
      ? "border-emerald-200 bg-emerald-50/50"
      : accent === "amber"
        ? "border-amber-200 bg-amber-50/50"
        : "border-slate-200 bg-white"
  return (
    <div className={`rounded-2xl border p-4 shadow-sm ${accentClass}`}>
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-bold text-slate-900">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{hint}</p>
    </div>
  )
}

function CommissionModal({
  count,
  commission_type,
  commission_value,
  is_active,
  saving,
  onClose,
  onChange,
  onSave,
}: {
  count: number
  commission_type: CommissionType
  commission_value: number
  is_active: boolean
  saving: boolean
  onClose: () => void
  onChange: (patch: Partial<ModalState>) => void
  onSave: () => void
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100">
            <Percent className="h-5 w-5 text-slate-700" />
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
            aria-label="Tutup"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <h3 className="mt-3 text-lg font-bold text-slate-900">
          {count > 1 ? `Atur komisi (${count} produk)` : "Atur komisi affiliate"}
        </h3>
        <p className="mt-1 text-sm text-slate-500">
          Isi persen atau nominal. Centang Aktif untuk mempublikasikan ke affiliate yang statusnya aktif.
        </p>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600">Tipe</label>
            <select
              value={commission_type}
              onChange={(e) => onChange({ commission_type: e.target.value as CommissionType })}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
            >
              <option value="percent">Persen (%)</option>
              <option value="fixed">Nominal (Rp)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600">Nilai</label>
            <input
              type="number"
              min={0}
              value={commission_value}
              onChange={(e) => onChange({ commission_value: Number(e.target.value) || 0 })}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
            />
          </div>
        </div>

        <label className="mt-5 flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
          <input
            type="checkbox"
            className="h-4 w-4"
            checked={is_active}
            onChange={(e) => onChange({ is_active: e.target.checked })}
          />
          <div>
            <p className="text-sm font-semibold text-slate-900">Aktif</p>
            <p className="text-xs text-slate-500">Publikasikan ke affiliate aktif (muncul di katalog mereka)</p>
          </div>
        </label>

        <div className="mt-6 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="flex-1 rounded-xl border border-slate-200 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={onSave}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            Simpan
          </button>
        </div>
      </div>
    </div>
  )
}
