"use client"

import { useEffect, useMemo, useState, type FormEvent } from "react"
import { pb } from "@/lib/pocketbase"
import { pbFile } from "@/lib/pbImage"
import type { Expedition } from "@/lib/expeditions"

const LOGO_MAX_BYTES = 2 * 1024 * 1024

type ExpeditionForm = {
  name: string
  tracking_url_template: string
  is_active: boolean
}

const COLLECTION = "expeditions"

const emptyForm: ExpeditionForm = {
  name: "",
  tracking_url_template: "",
  is_active: true,
}

export default function AdminExpeditionsPage() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [items, setItems] = useState<Expedition[]>([])
  const [query, setQuery] = useState("")

  const [openForm, setOpenForm] = useState(false)
  const [editing, setEditing] = useState<Expedition | null>(null)
  const [form, setForm] = useState<ExpeditionForm>(emptyForm)
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [logoPreview, setLogoPreview] = useState("")

  const load = async () => {
    setLoading(true)
    try {
      const res = await pb.collection(COLLECTION).getFullList<Expedition>({
        sort: "-is_active,name",
      })
      setItems(res || [])
    } catch (err) {
      console.error("LOAD EXPEDITIONS ERROR:", err)
      setItems([])
      alert("Gagal memuat data ekspedisi")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return items
    return items.filter((x) => `${x.name || ""}`.toLowerCase().includes(q))
  }, [items, query])

  const startCreate = () => {
    setEditing(null)
    setForm(emptyForm)
    setLogoFile(null)
    setLogoPreview("")
    setOpenForm(true)
  }

  const startEdit = (item: Expedition) => {
    setEditing(item)
    setForm({
      name: item.name || "",
      tracking_url_template: item.tracking_url_template || "",
      is_active: item.is_active !== false,
    })
    setLogoFile(null)
    setLogoPreview(item.logo ? pbFile(COLLECTION, item.id, item.logo) : "")
    setOpenForm(true)
  }

  const closeForm = () => {
    setOpenForm(false)
    setEditing(null)
    setForm(emptyForm)
    setLogoFile(null)
    setLogoPreview("")
  }

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith("image/")) {
      alert("Pilih file gambar (PNG/JPG/WebP).")
      e.target.value = ""
      return
    }
    if (file.size > LOGO_MAX_BYTES) {
      alert("Logo maks. 2 MB.")
      e.target.value = ""
      return
    }
    setLogoFile(file)
    setLogoPreview(URL.createObjectURL(file))
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return

    if (!form.name.trim()) return alert("Nama ekspedisi wajib diisi")
    if (!form.tracking_url_template.trim()) return alert("Template link pelacakan wajib diisi")
    if (!form.tracking_url_template.includes("{resi}")) {
      const ok = confirm(
        "Template belum mengandung {resi}.\n\nJika tetap disimpan, tombol Lacak Pesanan akan membuka halaman tracking tanpa auto isi nomor resi.\n\nLanjut simpan?"
      )
      if (!ok) return
    }

    setSaving(true)
    try {
      const payload: Record<string, unknown> = {
        name: form.name.trim(),
        tracking_url_template: form.tracking_url_template.trim(),
        is_active: form.is_active,
      }
      if (logoFile) payload.logo = logoFile

      if (editing) {
        await pb.collection(COLLECTION).update(editing.id, payload)
      } else {
        await pb.collection(COLLECTION).create(payload)
      }

      closeForm()
      await load()
    } catch (err) {
      console.error("SAVE EXPEDITION ERROR:", err)
      alert("Gagal menyimpan ekspedisi")
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (item: Expedition) => {
    if (!confirm(`Hapus ekspedisi ${item.name}?`)) return
    try {
      await pb.collection(COLLECTION).delete(item.id)
      await load()
    } catch (err) {
      console.error("DELETE EXPEDITION ERROR:", err)
      alert("Gagal menghapus ekspedisi")
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Pengaturan Ekspedisi</h1>
          <p className="mt-1 text-sm text-gray-500">
            Kelola kurir, logo untuk label pengiriman (100×75mm), dan template pelacakan resi.
          </p>
        </div>
        <button
          type="button"
          onClick={startCreate}
          className="rounded-lg bg-black px-5 py-3 text-sm font-semibold text-white"
        >
          Tambah Ekspedisi
        </button>
      </div>

      <div className="max-w-xl">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari ekspedisi..."
          className="w-full rounded-lg border p-3"
        />
      </div>

      <div className="rounded-xl border bg-white">
        {loading ? (
          <div className="p-8 text-sm text-gray-500">Memuat...</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-sm text-gray-500">Belum ada ekspedisi.</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-500">
              <tr>
                <th className="p-4 text-left">Logo</th>
                <th className="p-4 text-left">Nama</th>
                <th className="p-4 text-left">Template Tracking</th>
                <th className="p-4 text-left">Aktif</th>
                <th className="p-4 text-left">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((x) => (
                <tr key={x.id} className="border-t">
                  <td className="p-4">
                    {x.logo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={pbFile(COLLECTION, x.id, x.logo)}
                        alt=""
                        className="h-10 w-16 object-contain"
                      />
                    ) : (
                      <span className="text-xs text-gray-400">—</span>
                    )}
                  </td>
                  <td className="p-4 font-semibold">{x.name}</td>
                  <td className="p-4">
                    <div className="max-w-[520px] truncate text-gray-600">{x.tracking_url_template || "-"}</div>
                  </td>
                  <td className="p-4">
                    <span className={`rounded px-2 py-1 text-xs ${x.is_active === false ? "bg-gray-100 text-gray-600" : "bg-green-100 text-green-700"}`}>
                      {x.is_active === false ? "Nonaktif" : "Aktif"}
                    </span>
                  </td>
                  <td className="p-4">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => startEdit(x)}
                        className="rounded-lg border px-3 py-2 text-xs font-semibold hover:bg-gray-50"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(x)}
                        className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        Hapus
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {openForm && (
        <div className="fixed inset-0 z-[9999] flex items-end justify-center bg-black/40 p-4 sm:items-center">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6">
            <div className="mb-4">
              <h2 className="text-lg font-bold">{editing ? "Edit Ekspedisi" : "Tambah Ekspedisi"}</h2>
              <p className="text-sm text-gray-500">
                Agar nomor resi bisa auto terisi, gunakan placeholder <b>{"{resi}"}</b> di URL.
              </p>
              <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                Contoh (JNE): <code>https://www.jne.co.id/tracking-package?awb={"{resi}"}</code>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-sm font-semibold">Nama Ekspedisi</label>
                <input
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  className="mt-2 w-full rounded-lg border p-3"
                  placeholder="Contoh: JNE"
                />
              </div>

              <div>
                <label className="text-sm font-semibold">Template Link Pelacakan</label>
                <input
                  value={form.tracking_url_template}
                  onChange={(e) => setForm((p) => ({ ...p, tracking_url_template: e.target.value }))}
                  className="mt-2 w-full rounded-lg border p-3"
                  placeholder='Contoh: https://cekresi.com/?awb={resi}'
                />

                {!form.tracking_url_template.includes("{resi}") && form.tracking_url_template.trim() && (
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-yellow-200 bg-yellow-50 p-3 text-xs text-yellow-900">
                    <div>
                      Template ini belum mengandung <b>{"{resi}"}</b>. Link tracking akan dibuka tanpa auto isi resi.
                    </div>
                    <button
                      type="button"
                      className="rounded-md bg-black px-3 py-1.5 text-xs font-semibold text-white"
                      onClick={() => {
                        const v = form.tracking_url_template.trim()
                        // Best-effort helper: if URL already contains '?', append '&awb={resi}', else append '?awb={resi}'.
                        const next = v.includes("?") ? `${v}&awb={resi}` : `${v}?awb={resi}`
                        setForm((p) => ({ ...p, tracking_url_template: next }))
                      }}
                    >
                      Tambah {"{resi}"}
                    </button>
                  </div>
                )}
              </div>

              <div>
                <label className="text-sm font-semibold">Logo label pengiriman</label>
                <p className="mt-1 text-xs text-gray-500">
                  Tampil di stiker (mis. GoSend, JNE). PNG transparan disarankan, lebar ±100px.
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  {logoPreview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={logoPreview} alt="" className="h-12 max-w-[120px] object-contain" />
                  ) : (
                    <span className="text-xs text-gray-400">Belum ada logo</span>
                  )}
                  <input type="file" accept="image/*" onChange={handleLogoChange} />
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm font-semibold text-gray-700">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) => setForm((p) => ({ ...p, is_active: e.target.checked }))}
                />
                Aktif
              </label>

              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={closeForm}
                  className="rounded-lg border px-5 py-3 text-sm font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-black px-6 py-3 text-sm font-semibold text-white disabled:opacity-60"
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
