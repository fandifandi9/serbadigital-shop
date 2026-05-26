"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { pb } from "@/lib/pocketbase"
import { pbFile } from "@/lib/pbImage"
import { CircleHelp, Trash2, Power, X } from "lucide-react"

type Voucher = {
  id: string
  created?: string
  code?: string
  title?: string
  description?: string
  is_active?: boolean
  is_public?: boolean
  starts_at?: string
  ends_at?: string
  quota_total?: number
  quota_used?: number
  per_user_limit?: number
  min_subtotal?: number
  discount_type?: "percent" | "nominal" | string
  discount_value?: number
  max_discount?: number
  benefit_scope?: "price" | "shipping" | string
  target_scope?: "all" | "product" | string
  target_product_ids?: string
}

type ProductLite = {
  id: string
  name_id?: string
  name?: string
  name_en?: string
  title?: string
  sku?: string
  image?: string[] | string
  [key: string]: unknown
}

const emptyForm = {
  code: "",
  title: "",
  description: "",
  is_active: true,
  is_public: true,
  starts_at: "",
  ends_at: "",
  quota_total: 0,
  per_user_limit: 1,
  min_subtotal: 0,
  discount_type: "nominal",
  discount_value: 0,
  max_discount: 0,
  benefit_scope: "price",
  target_scope: "all",
  target_product_ids: "",
}

const formatIdNumber = (value: number) => {
  const num = Math.max(0, Number(value) || 0)
  return num.toLocaleString("id-ID")
}

const parseIdNumber = (raw: string, max?: number) => {
  const digitsOnly = String(raw || "").replace(/[^\d]/g, "")
  const parsed = Math.max(0, Number(digitsOnly || "0"))
  if (typeof max === "number") return Math.min(max, parsed)
  return parsed
}

const productLabel = (p: ProductLite) => {
  const fromNameId = typeof p.name_id === "string" ? p.name_id.trim() : ""
  const fromName = typeof p.name === "string" ? p.name.trim() : ""
  const fromNameEn = typeof p.name_en === "string" ? p.name_en.trim() : ""
  const fromTitle = typeof p.title === "string" ? p.title.trim() : ""
  return fromNameId || fromName || fromNameEn || fromTitle || p.id
}

const productImageUrl = (p: ProductLite) => {
  const raw = p.image
  const filename = Array.isArray(raw) ? raw[0] : typeof raw === "string" ? raw : ""
  if (!filename) return ""
  return pbFile("products", p.id, filename)
}

function FieldLabel({ text, tooltip }: { text: string; tooltip?: string }) {
  return (
    <div className="flex items-center gap-1">
      <p className="text-xs font-semibold text-slate-600">{text}</p>
      {tooltip ? (
        <span title={tooltip} className="inline-flex cursor-help text-slate-400 hover:text-slate-600" aria-label={tooltip}>
          <CircleHelp className="h-3.5 w-3.5" />
        </span>
      ) : null}
    </div>
  )
}

const getPbErrorMessage = (err: unknown) => {
  const anyErr = err as { message?: string; data?: Record<string, { message?: string }> }
  const top = String(anyErr?.message || "").trim()
  const data = anyErr?.data || {}
  const detail = Object.entries(data)
    .map(([key, val]) => `${key}: ${val?.message || "invalid"}`)
    .join(" | ")
  return [top, detail].filter(Boolean).join(" - ") || "Unknown error"
}

const toPbDateTime = (value?: string) => {
  const raw = String(value || "").trim()
  if (!raw) return null
  const parsed = new Date(raw)
  if (Number.isNaN(parsed.getTime())) return null
  return parsed.toISOString()
}

const toLocalDateTimeInput = (value?: string) => {
  const raw = String(value || "").trim()
  if (!raw) return ""
  const normalized = raw.includes("T") ? raw : raw.replace(" ", "T")
  const parsed = new Date(normalized)
  if (Number.isNaN(parsed.getTime())) return ""
  const year = parsed.getFullYear()
  const month = String(parsed.getMonth() + 1).padStart(2, "0")
  const day = String(parsed.getDate()).padStart(2, "0")
  const hour = String(parsed.getHours()).padStart(2, "0")
  const minute = String(parsed.getMinutes()).padStart(2, "0")
  return `${year}-${month}-${day}T${hour}:${minute}`
}

const toMs = (value?: string) => {
  const raw = String(value || "").trim()
  if (!raw) return null
  const normalized = raw.includes("T") ? raw : raw.replace(" ", "T")
  const parsed = new Date(normalized).getTime()
  return Number.isFinite(parsed) ? parsed : null
}

const voucherLiveLabel = (v: Voucher) => {
  if (!v.is_active) return "Nonaktif"
  const now = Date.now()
  const starts = toMs(v.starts_at)
  const ends = toMs(v.ends_at)
  if (starts && now < starts) return "Akan datang"
  if (ends && now > ends) return "Berakhir"
  return "Sedang tampil"
}

const voucherStatusTone = (v: Voucher) => {
  const label = voucherLiveLabel(v)
  if (label === "Sedang tampil") return "bg-emerald-100 text-emerald-700"
  if (label === "Akan datang") return "bg-amber-100 text-amber-700"
  if (label === "Berakhir") return "bg-rose-100 text-rose-700"
  return "bg-slate-100 text-slate-600"
}

const quotaTone = (v: Voucher) => {
  const total = Math.max(0, Number(v.quota_total) || 0)
  const used = Math.max(0, Number(v.quota_used) || 0)
  if (total <= 0) return "text-slate-600"
  const ratio = used / total
  if (ratio >= 1) return "text-rose-600"
  if (ratio >= 0.8) return "text-amber-600"
  return "text-emerald-700"
}

const formatDateDisplay = (value?: string) => {
  const dt = toLocalDateTimeInput(value)
  return dt ? dt.replace("T", " ") : "-"
}

function DateTimeInput({
  value,
  onChange,
  label,
  tooltip,
  inputCls,
}: {
  value: string
  onChange: (v: string) => void
  label: string
  tooltip?: string
  inputCls: string
}) {
  const timeRef = useRef<HTMLInputElement>(null)
  const datePart = value ? value.split("T")[0] || "" : ""
  const timePart = value ? value.split("T")[1] || "" : ""

  const merge = (d: string, t: string) => {
    if (!d) return onChange("")
    onChange(`${d}T${t || "00:00"}`)
  }

  return (
    <div className="space-y-1">
      <FieldLabel text={label} tooltip={tooltip} />
      <div className="flex gap-1.5">
        <input
          type="date"
          value={datePart}
          onChange={(e) => merge(e.target.value, timePart)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); timeRef.current?.focus() } }}
          className={`${inputCls} flex-1`}
        />
        <input
          ref={timeRef}
          type="time"
          value={timePart}
          onChange={(e) => merge(datePart, e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault()
              const next = (e.target as HTMLElement).closest(".space-y-1")?.parentElement?.nextElementSibling?.querySelector("input")
              if (next instanceof HTMLInputElement) next.focus()
            }
          }}
          className={`${inputCls} w-[7.5rem] shrink-0`}
        />
      </div>
    </div>
  )
}

export default function AdminVouchersPage() {
  const formRef = useRef<HTMLDivElement>(null)
  const [rows, setRows] = useState<Voucher[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState({ ...emptyForm })
  const [productQuery, setProductQuery] = useState("")
  const [productPool, setProductPool] = useState<ProductLite[]>([])
  const [productHits, setProductHits] = useState<ProductLite[]>([])
  const [productLoading, setProductLoading] = useState(false)
  const [productError, setProductError] = useState("")
  const isProductSpecificPriceVoucher = form.benefit_scope !== "shipping" && form.target_scope === "product"

  const selectedProductIds = useMemo(() => {
    return String(form.target_product_ids || "")
      .split(/[,;\n]/)
      .map((x) => x.trim())
      .filter(Boolean)
  }, [form.target_product_ids])

  const selectedProductMeta = useMemo(() => {
    const map = new Map(productPool.map((p) => [p.id, p]))
    return selectedProductIds.map((id) => map.get(id)).filter(Boolean) as ProductLite[]
  }, [selectedProductIds, productPool])

  useEffect(() => {
    if (!modalOpen) return
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !saving) resetForm() }
    document.addEventListener("keydown", onKey)
    document.body.style.overflow = "hidden"
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = "" }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modalOpen, saving])

  const load = async () => {
    setLoading(true)
    try {
      const res = await pb.collection("vouchers").getFullList<Voucher>({
        sort: "-created",
      })
      setRows(res || [])
    } catch {
      setRows([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  useEffect(() => {
    let cancelled = false
    const loadProducts = async () => {
      setProductLoading(true)
      setProductError("")
      try {
        const rows = await pb.collection("products").getFullList<ProductLite>({
          sort: "-created",
        })
        if (!cancelled) {
          setProductPool(Array.isArray(rows) ? rows : [])
        }
      } catch (err) {
        if (!cancelled) {
          setProductPool([])
          setProductError("Gagal memuat produk. Cek API rule collection products (List/Search).")
          console.error("LOAD PRODUCT PICKER ERROR:", err)
        }
      } finally {
        if (!cancelled) setProductLoading(false)
      }
    }
    void loadProducts()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const q = productQuery.trim().toLowerCase()
    if (!q || q.length < 2) {
      setProductHits([])
      return
    }
    const hits = productPool
      .filter((p) => {
        const keyword = `${productLabel(p)} ${p.name_id || ""} ${p.name_en || ""} ${p.sku || ""} ${p.id}`.toLowerCase()
        return keyword.includes(q)
      })
      .slice(0, 20)
    setProductHits(hits)
  }, [productQuery, productPool])

  const resetForm = () => {
    setEditingId(null)
    setForm({ ...emptyForm })
    setProductQuery("")
    setProductHits([])
    setProductError("")
    setModalOpen(false)
  }

  const openCreateModal = () => {
    setEditingId(null)
    setForm({ ...emptyForm })
    setProductQuery("")
    setProductHits([])
    setProductError("")
    setModalOpen(true)
  }

  const addTargetProduct = (id: string) => {
    const clean = String(id || "").trim()
    if (!clean) return
    setForm((prev) => {
      const list = String(prev.target_product_ids || "")
        .split(/[,;\n]/)
        .map((x) => x.trim())
        .filter(Boolean)
      if (list.includes(clean)) return prev
      return { ...prev, target_product_ids: [...list, clean].join(",") }
    })
  }

  const removeTargetProduct = (id: string) => {
    setForm((prev) => {
      const list = String(prev.target_product_ids || "")
        .split(/[,;\n]/)
        .map((x) => x.trim())
        .filter(Boolean)
      return { ...prev, target_product_ids: list.filter((x) => x !== id).join(",") }
    })
  }

  const submit = async () => {
    if (!form.code.trim()) return alert("Kode voucher wajib diisi")
    if ((Number(form.discount_value) || 0) <= 0) return alert("Nilai diskon wajib > 0")
    if (form.benefit_scope !== "shipping" && form.target_scope === "product" && !String(form.target_product_ids || "").trim()) {
      return alert("Untuk voucher produk khusus, ID produk target wajib diisi")
    }
    if (!isProductSpecificPriceVoucher && form.discount_type === "percent" && (Number(form.max_discount) || 0) <= 0) {
      return alert("Untuk diskon persen, maksimal diskon (Rp) wajib diisi lebih dari 0")
    }
    setSaving(true)
    const payload = {
      code: form.code.trim().toUpperCase(),
      title: form.title.trim(),
      description: form.description.trim(),
      is_active: Boolean(form.is_active),
      is_public: Boolean(form.is_public),
      starts_at: toPbDateTime(form.starts_at),
      ends_at: toPbDateTime(form.ends_at),
      quota_total: Math.max(0, Number(form.quota_total) || 0),
      per_user_limit: Math.max(0, Number(form.per_user_limit) || 0),
      min_subtotal: isProductSpecificPriceVoucher ? 0 : Math.max(0, Number(form.min_subtotal) || 0),
      discount_type: form.discount_type === "percent" ? "percent" : "nominal",
      discount_value: Math.max(0, Number(form.discount_value) || 0),
      max_discount: isProductSpecificPriceVoucher ? 0 : form.discount_type === "percent" ? Math.max(0, Number(form.max_discount) || 0) : 0,
      benefit_scope: form.benefit_scope === "shipping" ? "shipping" : "price",
      target_scope: form.target_scope === "product" ? "product" : "all",
      target_product_ids: form.target_scope === "product" ? String(form.target_product_ids || "").trim() : "",
    }

    const payloadFallback = {
      code: payload.code,
      title: payload.title,
      description: payload.description,
      is_active: payload.is_active,
      is_public: payload.is_public,
      starts_at: payload.starts_at,
      ends_at: payload.ends_at,
      quota_total: payload.quota_total,
      per_user_limit: payload.per_user_limit,
      min_subtotal: payload.min_subtotal,
      discount_type: payload.discount_type,
      discount_value: payload.discount_value,
      max_discount: payload.max_discount,
    }
    try {
      if (editingId) {
        try {
          await pb.collection("vouchers").update(editingId, payload)
        } catch {
          await pb.collection("vouchers").update(editingId, payloadFallback)
        }
      } else {
        try {
          await pb.collection("vouchers").create(payload)
        } catch {
          await pb.collection("vouchers").create(payloadFallback)
        }
      }
      setModalOpen(false)
      resetForm()
      await load()
    } catch (err) {
      console.error("SAVE VOUCHER ERROR:", err)
      alert(`Gagal simpan voucher: ${getPbErrorMessage(err)}`)
    } finally {
      setSaving(false)
    }
  }

  const stats = useMemo(() => {
    const active = rows.filter((r) => r.is_active).length
    const hidden = rows.filter((r) => !r.is_public).length
    return { total: rows.length, active, hidden }
  }, [rows])

  const toggleActive = async (v: Voucher) => {
    const next = !v.is_active
    const label = next ? "mengaktifkan" : "menonaktifkan"
    if (!confirm(`Yakin ingin ${label} voucher "${v.code}"?`)) return
    setTogglingId(v.id)
    try {
      await pb.collection("vouchers").update(v.id, { is_active: next })
      await load()
    } catch (err) {
      console.error("TOGGLE VOUCHER ERROR:", err)
      alert(`Gagal ${label}: ${getPbErrorMessage(err)}`)
    } finally {
      setTogglingId(null)
    }
  }

  const deleteVoucher = async (v: Voucher) => {
    const used = Number(v.quota_used) || 0
    const extra = used > 0 ? `\n\nVoucher ini sudah dipakai ${used}x. Data pemakaian akan hilang.` : ""
    if (!confirm(`Hapus voucher "${v.code}"?${extra}\n\nAksi ini tidak bisa dibatalkan.`)) return
    setDeletingId(v.id)
    try {
      await pb.collection("vouchers").delete(v.id)
      if (editingId === v.id) resetForm()
      await load()
    } catch (err) {
      console.error("DELETE VOUCHER ERROR:", err)
      alert(`Gagal menghapus: ${getPbErrorMessage(err)}`)
    } finally {
      setDeletingId(null)
    }
  }

  const inputCls = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-900/5"
  const selectCls = `${inputCls} appearance-none`
  const disabledCls = "disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400"

  const fillEditForm = (v: Voucher) => {
    setEditingId(v.id)
    setForm({
      code: v.code || "",
      title: v.title || "",
      description: v.description || "",
      is_active: Boolean(v.is_active),
      is_public: Boolean(v.is_public),
      starts_at: toLocalDateTimeInput(v.starts_at),
      ends_at: toLocalDateTimeInput(v.ends_at),
      quota_total: Number(v.quota_total) || 0,
      per_user_limit: Number(v.per_user_limit) || 0,
      min_subtotal: Number(v.min_subtotal) || 0,
      discount_type: String(v.discount_type || "nominal"),
      discount_value: Number(v.discount_value) || 0,
      max_discount: Number(v.max_discount) || 0,
      benefit_scope: String(v.benefit_scope || "price") === "shipping" ? "shipping" : "price",
      target_scope: String(v.target_scope || "all") === "product" ? "product" : "all",
      target_product_ids: String(v.target_product_ids || ""),
    })
    setModalOpen(true)
  }

  const quotaBar = (v: Voucher) => {
    const total = Math.max(0, Number(v.quota_total) || 0)
    const used = Math.max(0, Number(v.quota_used) || 0)
    if (total <= 0) return null
    const pct = Math.min(100, (used / total) * 100)
    const tone = pct >= 100 ? "bg-rose-500" : pct >= 80 ? "bg-amber-500" : "bg-emerald-500"
    return (
      <div className="mt-1.5 flex items-center gap-2">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200">
          <div className={`h-full rounded-full transition-all ${tone}`} style={{ width: `${pct}%` }} />
        </div>
        <span className="shrink-0 text-[10px] font-semibold tabular-nums text-slate-500">{used}/{total}</span>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Voucher</h1>
          <p className="mt-0.5 text-sm text-slate-500">Kelola voucher untuk checkout pelanggan.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex gap-2 text-center">
            <div className="rounded-xl border border-slate-200 bg-white px-3 py-1.5">
              <p className="text-base font-bold text-slate-900">{stats.total}</p>
              <p className="text-[9px] font-semibold uppercase tracking-wider text-slate-400">Total</p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5">
              <p className="text-base font-bold text-emerald-700">{stats.active}</p>
              <p className="text-[9px] font-semibold uppercase tracking-wider text-emerald-600">Aktif</p>
            </div>
          </div>
          <button type="button" onClick={openCreateModal} className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800">
            + Buat Voucher
          </button>
        </div>
      </div>

      {/* ========== MODAL FORM ========== */}
      {modalOpen ? (
        <div className="fixed inset-0 z-[9999] flex items-start justify-center overflow-y-auto bg-black/40 p-4 pt-[5vh] backdrop-blur-sm" onClick={(e) => { if (e.target === e.currentTarget && !saving) resetForm() }}>
          <div ref={formRef} className="relative w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
            {/* Modal header */}
            <div className="sticky top-0 z-10 flex items-center justify-between rounded-t-2xl border-b border-slate-100 bg-white px-5 py-3.5">
              <h2 className="text-base font-bold text-slate-900">
                {editingId ? `Edit: ${form.code || "Voucher"}` : "Buat Voucher Baru"}
              </h2>
              <button type="button" onClick={resetForm} disabled={saving} className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal body */}
            <div className="max-h-[70vh] space-y-5 overflow-y-auto p-5">
              {/* Section 1: Identitas */}
              <fieldset className="space-y-3">
                <legend className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Identitas Voucher</legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <FieldLabel text="Kode Voucher" tooltip="Kode yang diketik user saat checkout." />
                    <input value={form.code} onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))} placeholder="HEMAT10" className={inputCls} autoFocus />
                  </div>
                  <div className="space-y-1">
                    <FieldLabel text="Judul" tooltip="Nama voucher untuk admin & customer." />
                    <input value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} placeholder="Promo Mei Bersinar" className={inputCls} />
                  </div>
                </div>
                <div className="space-y-1">
                  <FieldLabel text="Deskripsi" tooltip="Keterangan singkat syarat & ketentuan." />
                  <textarea value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} placeholder="Deskripsi voucher..." className={inputCls} rows={2} />
                </div>
              </fieldset>

              {/* Section 2: Diskon */}
              <fieldset className="space-y-3">
                <legend className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Pengaturan Diskon</legend>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1">
                    <FieldLabel text="Benefit" tooltip="Diskon harga produk atau subsidi ongkir." />
                    <select value={form.benefit_scope} onChange={(e) => setForm((p) => ({ ...p, benefit_scope: e.target.value === "shipping" ? "shipping" : "price", target_scope: e.target.value === "shipping" ? "all" : p.target_scope, target_product_ids: e.target.value === "shipping" ? "" : p.target_product_ids }))} className={selectCls}>
                      <option value="price">Subsidi Harga</option>
                      <option value="shipping">Subsidi Ongkir</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <FieldLabel text="Tipe Diskon" />
                    <select value={form.discount_type} onChange={(e) => setForm((p) => { const t = e.target.value; return t === "nominal" ? { ...p, discount_type: t, max_discount: 0 } : { ...p, discount_type: t } })} className={selectCls}>
                      <option value="nominal">Nominal (Rp)</option>
                      <option value="percent">Persentase (%)</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <FieldLabel text={form.discount_type === "percent" ? "Diskon (%)" : "Diskon (Rp)"} />
                    <input type="text" inputMode="numeric" value={formatIdNumber(form.discount_value)} onChange={(e) => setForm((p) => ({ ...p, discount_value: p.discount_type === "percent" ? parseIdNumber(e.target.value, 100) : parseIdNumber(e.target.value) }))} placeholder={form.discount_type === "percent" ? "10" : "20.000"} className={inputCls} />
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1">
                    <FieldLabel text="Maks. Diskon (Rp)" tooltip="Batas atas untuk diskon persen." />
                    <input type="text" inputMode="numeric" value={formatIdNumber(form.max_discount)} onChange={(e) => setForm((p) => ({ ...p, max_discount: parseIdNumber(e.target.value) }))} disabled={form.discount_type !== "percent" || isProductSpecificPriceVoucher} placeholder="0" className={`${inputCls} ${disabledCls}`} />
                  </div>
                  <div className="space-y-1">
                    <FieldLabel text="Min. Belanja (Rp)" tooltip="Subtotal minimal agar voucher bisa dipakai." />
                    <input type="text" inputMode="numeric" value={formatIdNumber(form.min_subtotal)} onChange={(e) => setForm((p) => ({ ...p, min_subtotal: parseIdNumber(e.target.value) }))} disabled={isProductSpecificPriceVoucher} placeholder="0" className={`${inputCls} ${disabledCls}`} />
                  </div>
                  <div className="space-y-1">
                    <FieldLabel text="Cakupan Produk" />
                    <select value={form.target_scope} onChange={(e) => setForm((p) => { const s = e.target.value === "product" ? "product" : "all"; return s === "product" && p.benefit_scope !== "shipping" ? { ...p, target_scope: "product", min_subtotal: 0, max_discount: 0 } : { ...p, target_scope: s } })} disabled={form.benefit_scope === "shipping"} className={`${selectCls} ${disabledCls}`}>
                      <option value="all">Semua Produk</option>
                      <option value="product">Produk Tertentu</option>
                    </select>
                  </div>
                </div>

                {form.benefit_scope !== "shipping" && form.target_scope === "product" ? (
                  <div className="space-y-2 rounded-xl border border-violet-100 bg-violet-50/50 p-3">
                    <FieldLabel text="Produk Target" tooltip="Cari & pilih produk yang berlaku untuk voucher ini." />
                    <input value={productQuery} onChange={(e) => setProductQuery(e.target.value)} placeholder="Ketik nama produk..." className={inputCls} />
                    {productError ? (
                      <p className="text-xs text-rose-600">{productError}</p>
                    ) : productLoading ? (
                      <p className="text-xs text-slate-500">Memuat produk...</p>
                    ) : productQuery.trim().length >= 2 && productHits.length === 0 ? (
                      <p className="text-xs text-slate-500">Tidak ditemukan.</p>
                    ) : productHits.length > 0 ? (
                      <div className="max-h-36 space-y-1 overflow-y-auto">
                        {productHits.map((p) => (
                          <button key={p.id} type="button" onClick={() => addTargetProduct(p.id)} className="flex w-full items-center gap-2 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-left text-xs hover:bg-slate-50">
                            <div className="h-7 w-7 shrink-0 overflow-hidden rounded bg-slate-100">
                              {productImageUrl(p) ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={productImageUrl(p)} alt="" className="h-full w-full object-cover" />
                              ) : null}
                            </div>
                            <span className="min-w-0 truncate font-medium text-slate-700">{productLabel(p)}</span>
                            <span className="ml-auto shrink-0 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">+ Tambah</span>
                          </button>
                        ))}
                      </div>
                    ) : null}
                    {selectedProductIds.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {(selectedProductMeta.length ? selectedProductMeta : selectedProductIds.map((id) => ({ id } as ProductLite))).map((item) => (
                          <button key={item.id} type="button" onClick={() => removeTargetProduct(item.id)} className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs text-emerald-700 hover:bg-emerald-100">
                            {productLabel(item)} ✕
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-500">Belum ada produk terpilih.</p>
                    )}
                  </div>
                ) : null}
              </fieldset>

              {/* Section 3: Kuota & Jadwal */}
              <fieldset className="space-y-3">
                <legend className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Kuota & Jadwal</legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <FieldLabel text="Kuota Total" tooltip="Jumlah pemakaian voucher. 0 = tanpa batas." />
                    <input type="text" inputMode="numeric" value={formatIdNumber(form.quota_total)} onChange={(e) => setForm((p) => ({ ...p, quota_total: parseIdNumber(e.target.value) }))} placeholder="0 = tanpa batas" className={inputCls} />
                  </div>
                  <div className="space-y-1">
                    <FieldLabel text="Limit / User" tooltip="Maksimal pemakaian per akun. 0 = tanpa batas." />
                    <input type="text" inputMode="numeric" value={formatIdNumber(form.per_user_limit)} onChange={(e) => setForm((p) => ({ ...p, per_user_limit: parseIdNumber(e.target.value) }))} placeholder="1" className={inputCls} />
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <DateTimeInput label="Mulai Berlaku" tooltip="Kosongkan = langsung aktif." value={form.starts_at} onChange={(v) => setForm((p) => ({ ...p, starts_at: v }))} inputCls={inputCls} />
                  <DateTimeInput label="Berakhir" tooltip="Kosongkan = tanpa batas waktu." value={form.ends_at} onChange={(v) => setForm((p) => ({ ...p, ends_at: v }))} inputCls={inputCls} />
                </div>
              </fieldset>

              {/* Section 4: Visibilitas */}
              <fieldset className="space-y-3">
                <legend className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Visibilitas</legend>
                <div className="flex flex-wrap gap-5">
                  <label className="inline-flex cursor-pointer items-center gap-2.5">
                    <input type="checkbox" checked={form.is_active} onChange={(e) => setForm((p) => ({ ...p, is_active: e.target.checked }))} className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900/20" />
                    <span className="text-sm text-slate-700">Aktif</span>
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2.5">
                    <input type="checkbox" checked={form.is_public} onChange={(e) => setForm((p) => ({ ...p, is_public: e.target.checked }))} className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900/20" />
                    <span className="text-sm text-slate-700">Publik <span className="text-xs text-slate-400">(tampil ke customer)</span></span>
                  </label>
                </div>
              </fieldset>
            </div>

            {/* Modal footer */}
            <div className="sticky bottom-0 flex items-center gap-2 rounded-b-2xl border-t border-slate-100 bg-white px-5 py-3.5">
              <button type="button" onClick={() => void submit()} disabled={saving} className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-slate-800 disabled:opacity-60">
                {saving ? "Menyimpan..." : editingId ? "Simpan Perubahan" : "Buat Voucher"}
              </button>
              <button type="button" onClick={resetForm} disabled={saving} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60">
                Batal
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* ========== DAFTAR VOUCHER ========== */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-3">
          <h2 className="text-sm font-bold text-slate-800">Daftar Voucher</h2>
        </div>
        <div className="p-4">
          {loading ? (
            <p className="py-6 text-center text-sm text-slate-400">Memuat voucher...</p>
          ) : rows.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-400">Belum ada voucher. Buat yang pertama di atas.</p>
          ) : (
            <div className="space-y-2.5">
              {rows.map((v) => {
                const isEditing = editingId === v.id
                const discountText = v.discount_type === "percent"
                  ? `${v.discount_value || 0}%`
                  : `Rp ${(v.discount_value || 0).toLocaleString("id-ID")}`
                const scopeText = String(v.benefit_scope || "price").toLowerCase() === "shipping" ? "Ongkir" : "Harga"
                const remaining = Math.max(0, (Number(v.quota_total) || 0) - (Number(v.quota_used) || 0))

                return (
                  <div
                    key={v.id}
                    className={`group rounded-xl border transition-all ${
                      isEditing
                        ? "border-amber-300 bg-amber-50/40 ring-1 ring-amber-200"
                        : !v.is_active
                          ? "border-slate-200 bg-slate-50/50"
                          : "border-slate-200 bg-white hover:border-slate-300 hover:shadow-sm"
                    }`}
                  >
                    <div className="flex items-start gap-3 p-3.5 sm:items-center">
                      {/* Kode badge */}
                      <div className={`flex h-12 w-20 shrink-0 flex-col items-center justify-center rounded-lg border border-dashed text-center ${
                        v.is_active ? "border-slate-300 bg-slate-50" : "border-slate-200 bg-slate-100"
                      }`}>
                        <span className={`font-mono text-xs font-bold tracking-wider ${v.is_active ? "text-slate-800" : "text-slate-400 line-through"}`}>
                          {v.code || "—"}
                        </span>
                        <span className={`mt-0.5 text-[9px] font-semibold uppercase ${
                          scopeText === "Ongkir" ? "text-cyan-600" : "text-violet-600"
                        }`}>
                          {scopeText}
                        </span>
                      </div>

                      {/* Info */}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className={`text-sm font-semibold ${v.is_active ? "text-slate-900" : "text-slate-400"}`}>
                            {v.title || "Voucher"}
                          </p>
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${voucherStatusTone(v)}`}>
                            {voucherLiveLabel(v)}
                          </span>
                          {!v.is_public ? (
                            <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">Hidden</span>
                          ) : null}
                        </div>

                        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-slate-500">
                          <span className="font-semibold text-slate-700">{discountText}</span>
                          {Number(v.per_user_limit) > 0 ? <span>Limit {v.per_user_limit}x/user</span> : null}
                          {Number(v.min_subtotal) > 0 ? <span>Min. Rp {(v.min_subtotal || 0).toLocaleString("id-ID")}</span> : null}
                          {v.starts_at || v.ends_at ? (
                            <span>
                              {toLocalDateTimeInput(v.starts_at) ? formatDateDisplay(v.starts_at) : "Kapan saja"}
                              {" — "}
                              {toLocalDateTimeInput(v.ends_at) ? formatDateDisplay(v.ends_at) : "Tanpa batas"}
                            </span>
                          ) : (
                            <span>Tanpa jadwal</span>
                          )}
                        </div>

                        {/* Kuota bar */}
                        {Number(v.quota_total) > 0 ? (
                          <div className="mt-1">
                            {quotaBar(v)}
                            <p className={`mt-0.5 text-[10px] font-semibold ${quotaTone(v)}`}>
                              Terpakai {(Number(v.quota_used) || 0).toLocaleString("id-ID")} · Sisa {remaining.toLocaleString("id-ID")}
                            </p>
                          </div>
                        ) : (
                          <p className="mt-1 text-[10px] text-slate-400">Kuota tak terbatas · Terpakai {(Number(v.quota_used) || 0).toLocaleString("id-ID")}</p>
                        )}
                      </div>

                      {/* Actions */}
                      <div className="flex shrink-0 flex-col gap-1 sm:flex-row sm:items-center sm:gap-1.5">
                        <button type="button" onClick={() => fillEditForm(v)} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50">
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void toggleActive(v)}
                          disabled={togglingId === v.id}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
                            v.is_active
                              ? "border-amber-200 text-amber-700 hover:bg-amber-50"
                              : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                          }`}
                        >
                          <Power className="h-3 w-3" />
                          {togglingId === v.id ? "..." : v.is_active ? "Off" : "On"}
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteVoucher(v)}
                          disabled={deletingId === v.id}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
                        >
                          <Trash2 className="h-3 w-3" />
                          {deletingId === v.id ? "..." : "Hapus"}
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

