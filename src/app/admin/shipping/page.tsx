"use client"

import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react"
import { pb } from "@/lib/pocketbase"
import {
  SHIPPING_SERVICE_OPTIONS,
  SHIPPING_SERVICE_VALUES,
  labelForCanonicalShippingService,
  normalizeShippingServiceForLookup,
  type CanonicalShippingService,
} from "@/lib/shippingServices"
import {
  canonicalShippingCityKey,
  shippingCityStorageLabel,
} from "@/lib/shippingCityMatch"
import { Pencil, Plus, Trash2, X } from "lucide-react"

type ShippingRateRecord = {
  id: string
  service: string
  city: string
  price_per_kg: number
  created: string
  updated?: string
}

/** Satu kota = empat tarif (satu baris UI; di PB tetap 1 record per layanan). */
type CityRateBundle = {
  /** Kunci unik: kota normalisasi (huruf kecil). */
  key: string
  /** Tampilan kota (teks dari data terbaru). */
  displayCity: string
  prices: Record<CanonicalShippingService, number>
  ids: Partial<Record<CanonicalShippingService, string>>
}

type BundleFormState = {
  city: string
} & Record<CanonicalShippingService, string>

const emptyBundleForm = (): BundleFormState => ({
  city: "",
  same_day: "",
  next_day: "",
  reguler: "",
  ekonomi: "",
})

const normalizeCityKey = (c: string) => canonicalShippingCityKey(c)

const formatCurrency = (value?: number) => `Rp ${(value || 0).toLocaleString("id-ID")}`

/** Angka Indonesia: titik pemisah ribuan boleh diabaikan. */
function parsePricePerKg(raw: string): number {
  const cleaned = String(raw || "")
    .trim()
    .replace(/\./g, "")
    .replace(/,/g, ".")
  const n = Number(cleaned)
  return Number.isFinite(n) ? Math.max(0, Math.round(n)) : NaN
}

const safeStringify = (value: unknown) => {
  const seen = new WeakSet<object>()
  return JSON.stringify(
    value,
    (_key, val) => {
      if (typeof val === "object" && val !== null) {
        if (seen.has(val)) return "[Circular]"
        seen.add(val)
      }
      return val
    },
    2
  )
}

const getPocketBaseErrorMessage = (err: unknown) => {
  const anyErr = err as {
    message?: string
    status?: number
    data?: unknown
    response?: unknown
    url?: string
  }
  const data = anyErr?.data as
    | { message?: string; data?: Record<string, { message?: string }> }
    | undefined
  const topMessage =
    data?.message ||
    anyErr?.message ||
    (anyErr?.status ? `Request gagal (${anyErr.status})` : "Terjadi kesalahan")
  const fields = data?.data
  if (fields && typeof fields === "object") {
    const fieldMessages = Object.entries(fields)
      .map(([field, info]) => `${field}: ${info?.message || "invalid"}`)
      .join("\n")
    if (fieldMessages.trim().length > 0) return `${topMessage}\n\n${fieldMessages}`
  }
  return `${topMessage}\n\n${safeStringify({
    status: anyErr?.status,
    url: anyErr?.url,
    message: anyErr?.message,
    data: anyErr?.data,
    response: anyErr?.response,
  })}`
}

/** Gabungkan duplikat (kota + service sama) — ambil record dengan `updated`/`created` terbaru. */
function dedupeRates(rates: ShippingRateRecord[]): ShippingRateRecord[] {
  const best = new Map<string, ShippingRateRecord>()
  for (const r of rates) {
    const cityK = normalizeCityKey(r.city || "")
    const svc = normalizeShippingServiceForLookup(String(r.service || ""))
    const mapKey = `${cityK}::${svc}`
    const prev = best.get(mapKey)
    const tNew = new Date(r.updated || r.created || 0).getTime()
    const tOld = prev ? new Date(prev.updated || prev.created || 0).getTime() : -1
    if (!prev || tNew >= tOld) best.set(mapKey, r)
  }
  return Array.from(best.values())
}

function buildBundles(rates: ShippingRateRecord[]): CityRateBundle[] {
  const merged = dedupeRates(rates)
  const byCity = new Map<string, CityRateBundle>()

  for (const r of merged) {
    const key = normalizeCityKey(r.city || "")
    if (!key) continue
    const svc = normalizeShippingServiceForLookup(String(r.service || "")) as CanonicalShippingService
    if (!SHIPPING_SERVICE_VALUES.includes(svc)) continue

    let b = byCity.get(key)
    if (!b) {
      b = {
        key,
        displayCity: String(r.city || "").trim(),
        prices: { same_day: 0, next_day: 0, reguler: 0, ekonomi: 0 },
        ids: {},
      }
      byCity.set(key, b)
    }
    b.displayCity = String(r.city || "").trim() || b.displayCity
    b.prices[svc] = Number(r.price_per_kg) || 0
    b.ids[svc] = r.id
  }

  return Array.from(byCity.values()).sort((a, b) => a.displayCity.localeCompare(b.displayCity, "id"))
}

export default function AdminShippingRatesPage() {
  const [rates, setRates] = useState<ShippingRateRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")

  const [isOpen, setIsOpen] = useState(false)
  /** null = tambah kota baru; string = key kota yang diedit */
  const [editingCityKey, setEditingCityKey] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [form, setForm] = useState<BundleFormState>(() => emptyBundleForm())

  const bundles = useMemo(() => buildBundles(rates), [rates])

  const filteredBundles = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return bundles
    return bundles.filter((b) => {
      const priceStr = SHIPPING_SERVICE_VALUES.map((s) => String(b.prices[s])).join(" ")
      return `${b.displayCity} ${priceStr}`.toLowerCase().includes(q)
    })
  }, [bundles, search])

  const loadRates = async () => {
    setLoading(true)
    try {
      const res = await pb.collection("shipping_rates").getFullList<ShippingRateRecord>({
        sort: "-created",
      })
      setRates(Array.isArray(res) ? res : [])
    } catch (err) {
      console.error("LOAD SHIPPING RATES ERROR:", err)
      setRates([])
      alert("Gagal memuat data ongkir")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadRates()
  }, [])

  const openCreate = () => {
    setEditingCityKey(null)
    setSaveError(null)
    setForm(emptyBundleForm())
    setIsOpen(true)
  }

  const openEdit = (b: CityRateBundle) => {
    setEditingCityKey(b.key)
    setSaveError(null)
    setForm({
      city: b.displayCity,
      same_day: String(b.prices.same_day),
      next_day: String(b.prices.next_day),
      reguler: String(b.prices.reguler),
      ekonomi: String(b.prices.ekonomi),
    })
    setIsOpen(true)
  }

  const closeModal = () => {
    if (saving) return
    setIsOpen(false)
    setEditingCityKey(null)
    setSaveError(null)
  }

  const handleFormChange = (e: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  const validateBundleForm = (): string | null => {
    const city = form.city.trim()
    if (!city) return "Kota wajib diisi"
    for (const svc of SHIPPING_SERVICE_VALUES) {
      const raw = form[svc]
      if (!String(raw).trim()) return `Harga ${labelForCanonicalShippingService(svc) ?? svc} wajib diisi`
      const p = parsePricePerKg(String(raw))
      if (!Number.isFinite(p)) return `Harga ${labelForCanonicalShippingService(svc) ?? svc} tidak valid`
    }
    return null
  }

  const saveBundle = async (): Promise<string | null> => {
    const err = validateBundleForm()
    if (err) return err

    const cityTrim = form.city.trim()
    const key = normalizeCityKey(cityTrim)
    const cityStored = shippingCityStorageLabel(cityTrim)

    if (!editingCityKey && bundles.some((b) => b.key === key)) {
      return `Kota "${cityStored}" sudah ada. Ubah lewat Edit atau hapus dulu.`
    }

    const existing = editingCityKey ? bundles.find((b) => b.key === editingCityKey) : undefined
    if (editingCityKey && key !== editingCityKey) {
      return "Saat edit, nama kota tidak boleh diubah (hapus kota ini lalu tambah baru untuk nama lain)."
    }

    /** Tambah kota: selalu 4 record (harga boleh 0). */
    if (!editingCityKey) {
      for (const svc of SHIPPING_SERVICE_VALUES) {
        const price = parsePricePerKg(form[svc])
        await pb.collection("shipping_rates").create({
          city: cityStored,
          service: svc,
          price_per_kg: Number.isFinite(price) ? price : 0,
        })
      }
      return null
    }

    /** Edit: update / hapus (harga 0) / buat layanan yang belum ada. */
    for (const svc of SHIPPING_SERVICE_VALUES) {
      const price = parsePricePerKg(form[svc])
      const id = existing?.ids[svc]

      if (id) {
        if (price <= 0) {
          await pb.collection("shipping_rates").delete(id)
        } else {
          await pb.collection("shipping_rates").update(id, {
            city: cityStored,
            service: svc,
            price_per_kg: price,
          })
        }
      } else if (price > 0) {
        await pb.collection("shipping_rates").create({
          city: cityStored,
          service: svc,
          price_per_kg: price,
        })
      }
    }

    return null
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return
    setSaveError(null)

    setSaving(true)
    try {
      const err = await saveBundle()
      if (err) {
        alert(err)
        return
      }
      closeModal()
      await loadRates()
    } catch (err) {
      console.error("SAVE BUNDLE ERROR:", err)
      setSaveError(getPocketBaseErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const deleteBundle = async (b: CityRateBundle) => {
    const ok = window.confirm(`Hapus semua ongkir untuk kota "${b.displayCity}"?`)
    if (!ok) return
    try {
      for (const svc of SHIPPING_SERVICE_VALUES) {
        const id = b.ids[svc]
        if (id) await pb.collection("shipping_rates").delete(id)
      }
      await loadRates()
    } catch (err) {
      console.error("DELETE BUNDLE ERROR:", err)
      alert("Gagal menghapus data ongkir")
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Ongkir</h1>
          <p className="mt-1 text-sm text-gray-500">Satu baris per kota — isi empat harga / kg sekaligus (tanpa duplikat kota).</p>
          <p className="mt-2 max-w-3xl text-xs leading-relaxed text-gray-600">
            Layanan: <b>Same day</b>, <b>Next day</b>, <b>Reguler</b>, <b>Ekonomi</b>. Contoh Jakarta: isi keempat kolom
            (mis. 150000, 40000, 25000, 15000). Di PocketBase tetap tersimpan sebagai beberapa baris{" "}
            <code className="rounded bg-gray-100 px-1">shipping_rates</code> (satu per layanan).
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-lg bg-black px-4 py-2 text-sm font-medium text-white"
        >
          <Plus size={16} />
          Tambah kota
        </button>
      </div>

      <input
        placeholder="Cari kota / harga..."
        className="w-full max-w-md rounded-lg border bg-white p-3"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      <div className="overflow-x-auto rounded-xl border bg-white">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-gray-50 text-gray-500">
            <tr>
              <th className="p-3 text-left">Kota</th>
              {SHIPPING_SERVICE_OPTIONS.map((o) => (
                <th key={o.value} className="p-3 text-right">
                  {o.label} / kg
                </th>
              ))}
              <th className="p-3 text-left">Aksi</th>
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-gray-500">
                  Loading...
                </td>
              </tr>
            ) : (
              filteredBundles.map((b) => (
                <tr key={b.key} className="border-t">
                  <td className="p-3 font-medium">{b.displayCity}</td>
                  {SHIPPING_SERVICE_VALUES.map((svc) => (
                    <td key={svc} className="p-3 text-right tabular-nums">
                      {formatCurrency(b.prices[svc])}
                    </td>
                  ))}
                  <td className="p-3">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => openEdit(b)}
                        className="text-gray-600 hover:text-black"
                        aria-label={`Edit ongkir ${b.displayCity}`}
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteBundle(b)}
                        className="text-red-500 hover:text-red-700"
                        aria-label={`Hapus ongkir ${b.displayCity}`}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}

            {!loading && filteredBundles.length === 0 && (
              <tr className="border-t">
                <td colSpan={6} className="p-8 text-center text-sm text-gray-500">
                  Belum ada kota. Klik &quot;Tambah kota&quot;.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[95vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold">{editingCityKey ? "Edit ongkir kota" : "Tambah kota"}</h2>
                <p className="mt-1 text-sm text-gray-500">
                  Isi nama kota dan harga per kg untuk keempat layanan. Titik sebagai pemisah ribuan boleh (contoh:
                  50.000).
                </p>
                <p className="mt-1 text-xs text-gray-500">
                  Field <code className="rounded bg-gray-100 px-1">service</code> di PocketBase:{" "}
                  <code className="rounded bg-gray-100 px-1">same_day</code>,{" "}
                  <code className="rounded bg-gray-100 px-1">next_day</code>,{" "}
                  <code className="rounded bg-gray-100 px-1">reguler</code>,{" "}
                  <code className="rounded bg-gray-100 px-1">ekonomi</code>.
                </p>
              </div>

              <button
                type="button"
                onClick={closeModal}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-50 hover:text-black"
                aria-label="Tutup"
              >
                <X size={18} />
              </button>
            </div>

            {saveError && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 whitespace-pre-line">
                {saveError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <label className="block space-y-1">
                <span className="text-sm font-medium">Kota</span>
                <input
                  name="city"
                  className="w-full rounded-lg border p-3 disabled:bg-gray-100"
                  placeholder="Jakarta"
                  value={form.city}
                  onChange={handleFormChange}
                  disabled={editingCityKey !== null}
                  autoComplete="off"
                />
                {editingCityKey ? (
                  <span className="text-xs text-gray-500">Nama kota tidak bisa diubah di sini — hapus lalu tambah baru jika perlu mengganti nama.</span>
                ) : null}
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                {SHIPPING_SERVICE_OPTIONS.map((opt) => (
                  <label key={opt.value} className="space-y-1">
                    <span className="text-sm font-medium">
                      {opt.label} <span className="font-normal text-gray-500">(Rp / kg)</span>
                    </span>
                    <input
                      name={opt.value}
                      inputMode="numeric"
                      className="w-full rounded-lg border p-3"
                      placeholder="50000"
                      value={form[opt.value]}
                      onChange={handleFormChange}
                    />
                  </label>
                ))}
              </div>

              <p className="text-xs text-gray-500">
                Simpan dengan harga <b>0</b> pada layanan yang sudah ada akan <b>menghapus</b> tarif layanan itu untuk
                kota ini (mode edit).
              </p>

              <div className="flex gap-3 pt-2">
                <button type="button" onClick={closeModal} disabled={saving} className="w-full rounded-lg border py-2">
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full rounded-lg bg-black py-2 text-white disabled:opacity-60"
                >
                  {saving ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
