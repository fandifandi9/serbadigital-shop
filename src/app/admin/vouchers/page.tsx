"use client"

import { useEffect, useMemo, useState } from "react"
import { pb } from "@/lib/pocketbase"
import { pbFile } from "@/lib/pbImage"
import { CircleHelp } from "lucide-react"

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

export default function AdminVouchersPage() {
  const [rows, setRows] = useState<Voucher[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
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

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Voucher</h1>
        <p className="text-sm text-slate-500">Kelola voucher publik dan hidden untuk checkout.</p>
        <p className="mt-1 text-xs text-slate-600">
          Total {stats.total} · Aktif {stats.active} · Hidden {stats.hidden}
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-2">
          <div className="space-y-1">
            <FieldLabel text="Kode Voucher" tooltip="Kode ini dipakai user saat checkout." />
            <input
              value={form.code}
              onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
              placeholder="Contoh: HEMAT10"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-slate-400"
            />
          </div>
          <div className="space-y-1">
            <FieldLabel text="Judul Voucher" tooltip="Nama internal untuk memudahkan admin." />
            <input
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="Contoh: Promo Mei Bersinar"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-slate-400"
            />
          </div>
          <div className="space-y-1 md:col-span-2">
            <FieldLabel text="Deskripsi" tooltip="Akan membantu menjelaskan syarat voucher." />
            <textarea
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Deskripsi singkat voucher"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-slate-400"
              rows={2}
            />
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm((p) => ({ ...p, is_active: e.target.checked }))}
            />
            Aktif
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.is_public}
              onChange={(e) => setForm((p) => ({ ...p, is_public: e.target.checked }))}
            />
            Publik (hapus centang = hidden)
          </label>

          <div className="space-y-1">
            <FieldLabel text="Mulai Berlaku" tooltip="Kosongkan jika langsung aktif sekarang." />
            <input
              type="datetime-local"
              value={form.starts_at}
              onChange={(e) => setForm((p) => ({ ...p, starts_at: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-slate-400"
            />
          </div>
          <div className="space-y-1">
            <FieldLabel text="Berakhir Pada" tooltip="Kosongkan jika tanpa tanggal kedaluwarsa." />
            <input
              type="datetime-local"
              value={form.ends_at}
              onChange={(e) => setForm((p) => ({ ...p, ends_at: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-slate-400"
            />
          </div>

          <div className="space-y-1">
            <FieldLabel text="Kuota Total" tooltip="Total berapa kali voucher bisa dipakai." />
            <input
              type="text"
              inputMode="numeric"
              value={formatIdNumber(form.quota_total)}
              onChange={(e) => setForm((p) => ({ ...p, quota_total: parseIdNumber(e.target.value) }))}
              placeholder="0"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-slate-400"
            />
            <p className="text-[11px] text-slate-500">Isi 0 jika tanpa batas.</p>
          </div>
          <div className="space-y-1">
            <FieldLabel text="Limit per User" tooltip="Batas pemakaian voucher untuk satu akun." />
            <input
              type="text"
              inputMode="numeric"
              value={formatIdNumber(form.per_user_limit)}
              onChange={(e) => setForm((p) => ({ ...p, per_user_limit: parseIdNumber(e.target.value) }))}
              placeholder="1"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-slate-400"
            />
            <p className="text-[11px] text-slate-500">Isi 0 jika tanpa batas per akun.</p>
          </div>

          <div className="space-y-1">
            <FieldLabel text="Minimal Belanja (Rp)" tooltip="Subtotal minimal agar voucher bisa dipakai." />
            <input
              type="text"
              inputMode="numeric"
              value={formatIdNumber(form.min_subtotal)}
              onChange={(e) => setForm((p) => ({ ...p, min_subtotal: parseIdNumber(e.target.value) }))}
              disabled={isProductSpecificPriceVoucher}
              placeholder="0"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-slate-400 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
            />
            <p className="text-[11px] text-slate-500">
              {isProductSpecificPriceVoucher ? "Nonaktif untuk voucher produk tertentu." : "Isi 0 jika tanpa minimal transaksi."}
            </p>
          </div>
          <div className="space-y-1">
            <FieldLabel text="Benefit Voucher" tooltip="Pilih diskon untuk harga produk atau ongkir." />
            <select
              value={form.benefit_scope}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  benefit_scope: e.target.value === "shipping" ? "shipping" : "price",
                  target_scope: e.target.value === "shipping" ? "all" : p.target_scope,
                  target_product_ids: e.target.value === "shipping" ? "" : p.target_product_ids,
                }))
              }
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-slate-400"
            >
              <option value="price">Subsidi Harga</option>
              <option value="shipping">Subsidi Ongkir</option>
            </select>
          </div>
          <div className="space-y-1">
            <FieldLabel text="Cakupan Produk" tooltip="Untuk subsidi harga: semua produk atau hanya produk tertentu." />
            <select
              value={form.target_scope}
              onChange={(e) =>
                setForm((p) => {
                  const nextScope = e.target.value === "product" ? "product" : "all"
                  if (nextScope === "product" && p.benefit_scope !== "shipping") {
                    return { ...p, target_scope: "product", min_subtotal: 0, max_discount: 0 }
                  }
                  return { ...p, target_scope: nextScope }
                })
              }
              disabled={form.benefit_scope === "shipping"}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-slate-400 disabled:cursor-not-allowed disabled:bg-slate-100"
            >
              <option value="all">Semua Produk</option>
              <option value="product">Produk Tertentu</option>
            </select>
          </div>
          {form.benefit_scope !== "shipping" && form.target_scope === "product" ? (
            <div className="space-y-1 md:col-span-2">
              <FieldLabel text="Produk Target" tooltip="Cari produk lalu klik untuk menambahkan ke voucher." />
              <input
                value={productQuery}
                onChange={(e) => setProductQuery(e.target.value)}
                placeholder="Cari nama produk..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-slate-400"
              />
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-2">
                {productError ? (
                  <p className="text-xs text-rose-600">{productError}</p>
                ) : productLoading ? (
                  <p className="text-xs text-slate-500">Mencari produk...</p>
                ) : productQuery.trim().length < 2 ? (
                  <p className="text-xs text-slate-500">Ketik minimal 2 huruf untuk mencari produk.</p>
                ) : productHits.length === 0 ? (
                  <p className="text-xs text-slate-500">Produk tidak ditemukan.</p>
                ) : (
                  <div className="space-y-1">
                    {productHits.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => addTargetProduct(p.id)}
                        className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-left text-xs hover:bg-slate-50"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <div className="h-8 w-8 shrink-0 overflow-hidden rounded bg-slate-100">
                            {productImageUrl(p) ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={productImageUrl(p)} alt="" className="h-full w-full object-cover" />
                            ) : null}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-slate-700">{productLabel(p)}</p>
                            <p className="truncate text-[10px] text-slate-500">
                              SKU: {p.sku || "-"} · ID: {p.id}
                            </p>
                          </div>
                        </div>
                        <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">Tambah</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {selectedProductIds.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {(selectedProductMeta.length ? selectedProductMeta : selectedProductIds.map((id) => ({ id } as ProductLite))).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => removeTargetProduct(item.id)}
                      className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs text-emerald-700 hover:bg-emerald-100"
                    >
                      {productLabel(item)} ({item.sku || item.id}) ✕
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-slate-500">Belum ada produk terpilih.</p>
              )}

              <input
                value={form.target_product_ids}
                onChange={(e) => setForm((p) => ({ ...p, target_product_ids: e.target.value }))}
                placeholder="Sinkron otomatis dari picker (opsional edit manual)"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-500 outline-none focus:border-slate-300"
              />
            </div>
          ) : null}
          <div className="space-y-1">
            <FieldLabel text="Tipe Diskon" tooltip="Nominal untuk angka rupiah, persen untuk potongan %." />
            <select
              value={form.discount_type}
              onChange={(e) =>
                setForm((p) => {
                  const nextType = e.target.value
                  if (nextType === "nominal") {
                    return { ...p, discount_type: nextType, max_discount: 0 }
                  }
                  return { ...p, discount_type: nextType }
                })
              }
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-slate-400"
            >
              <option value="nominal">Nominal (Rp)</option>
              <option value="percent">Persentase (%)</option>
            </select>
          </div>
          <div className="space-y-1">
            <FieldLabel
              text={`Nilai Diskon ${form.discount_type === "percent" ? "(%)" : "(Rp)"}`}
              tooltip={form.discount_type === "percent" ? "Contoh 10 berarti diskon 10%." : "Contoh 20.000 berarti diskon Rp20.000."}
            />
            <input
              type="text"
              inputMode="numeric"
              value={formatIdNumber(form.discount_value)}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  discount_value: p.discount_type === "percent" ? parseIdNumber(e.target.value, 100) : parseIdNumber(e.target.value),
                }))
              }
              placeholder={form.discount_type === "percent" ? "Contoh: 10" : "Contoh: 20.000"}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-slate-400"
            />
            <p className="text-[11px] text-slate-500">Wajib diisi lebih dari 0.</p>
          </div>
          <div className="space-y-1">
            <FieldLabel text="Maksimal Diskon (Rp)" tooltip="Batas atas diskon untuk tipe persen." />
            <input
              type="text"
              inputMode="numeric"
              value={formatIdNumber(form.max_discount)}
              onChange={(e) => setForm((p) => ({ ...p, max_discount: parseIdNumber(e.target.value) }))}
              disabled={form.discount_type !== "percent" || isProductSpecificPriceVoucher}
              placeholder="0"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-slate-400 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
            />
            <p className="text-[11px] text-slate-500">
              {isProductSpecificPriceVoucher
                ? "Nonaktif untuk voucher produk tertentu."
                : form.discount_type === "percent"
                ? "Wajib diisi untuk diskon persen."
                : "Nonaktif untuk diskon nominal."}
            </p>
          </div>
        </div>

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => void submit()}
            disabled={saving}
            className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-70"
          >
            {saving ? "Menyimpan..." : editingId ? "Update Voucher" : "Tambah Voucher"}
          </button>
          <button
            type="button"
            onClick={resetForm}
            className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Reset
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        {loading ? (
          <p className="text-sm text-slate-500">Memuat voucher...</p>
        ) : rows.length === 0 ? (
          <p className="text-sm text-slate-500">Belum ada voucher.</p>
        ) : (
          <div className="space-y-2">
            {rows.map((v) => (
              <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 p-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {v.code || "-"} · {v.title || "Voucher"}
                  </p>
                  <p className="mt-0.5 text-[11px] font-medium text-slate-700">
                    Status:{" "}
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${voucherStatusTone(v)}`}>
                      {voucherLiveLabel(v)}
                    </span>
                    {v.starts_at || v.ends_at ? (
                      <>
                        {" · "}
                        {toLocalDateTimeInput(v.starts_at) ? `Mulai ${toLocalDateTimeInput(v.starts_at).replace("T", " ")}` : "Mulai kapan saja"}
                        {" · "}
                        {toLocalDateTimeInput(v.ends_at) ? `Sampai ${toLocalDateTimeInput(v.ends_at).replace("T", " ")}` : "Tanpa batas akhir"}
                      </>
                    ) : (
                      " · Tanpa jadwal tanggal"
                    )}
                  </p>
                  <p className="text-[11px] text-slate-500">Dibuat: {formatDateDisplay(v.created)}</p>
                  <p className="text-xs text-slate-500">
                    {v.discount_type === "percent" ? `${v.discount_value || 0}%` : `Rp ${(v.discount_value || 0).toLocaleString("id-ID")}`} ·{" "}
                    {String(v.benefit_scope || "price").toLowerCase() === "shipping" ? "Subsidi Ongkir" : "Subsidi Harga"} ·{" "}
                    {String(v.target_scope || "all").toLowerCase() === "product" ? "Produk Tertentu" : "Semua Produk"} ·{" "}
                    {v.is_public ? "Publik" : "Hidden"} · {v.is_active ? "Aktif" : "Nonaktif"}
                  </p>
                  <p className={`text-xs ${quotaTone(v)}`}>
                    Terpakai: {(Number(v.quota_used) || 0).toLocaleString("id-ID")} ·
                    Sisa: {(Math.max(0, (Number(v.quota_total) || 0) - (Number(v.quota_used) || 0))).toLocaleString("id-ID")}
                    {Number(v.quota_total) > 0
                      ? ` dari ${(Number(v.quota_total) || 0).toLocaleString("id-ID")}`
                      : " (kuota tak terbatas)"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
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
                  }}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Edit
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

