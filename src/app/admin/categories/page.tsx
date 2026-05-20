"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { pbFile } from "@/lib/pbImage"
import { CATEGORIES_COLLECTION, categoryProductKey, fetchAllCategoriesAdmin, type CategoryRecord } from "@/lib/categories"
import { pb } from "@/lib/pocketbase"
import { Loader2, PencilLine, Plus, Search, Trash2 } from "lucide-react"

export default function AdminCategoriesPage() {
  const [items, setItems] = useState<CategoryRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const load = async () => {
    try {
      setLoading(true)
      const list = await fetchAllCategoriesAdmin()
      setItems(list)
    } catch (e) {
      console.error(e)
      alert("Gagal memuat kategori. Pastikan koleksi PocketBase \"categories\" sudah dibuat.")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return items
    return items.filter((c) => {
      const key = categoryProductKey(c).toLowerCase()
      return (
        (c.name_id || "").toLowerCase().includes(q) ||
        (c.name_en || "").toLowerCase().includes(q) ||
        key.includes(q)
      )
    })
  }, [items, search])

  const handleDelete = async (row: CategoryRecord) => {
    const key = categoryProductKey(row)
    if (!confirm(`Hapus kategori "${row.name_id || key}"?`)) return
    try {
      setDeletingId(row.id)
      const escaped = key.replaceAll('"', '\\"')
      const used = await pb.collection("products").getList(1, 1, {
        filter: `category = "${escaped}"`,
      })
      if ((used.totalItems || 0) > 0) {
        alert(
          "Kategori masih dipakai oleh produk. Ubah kategori produk terlebih dahulu, lalu hapus lagi."
        )
        return
      }
      await pb.collection(CATEGORIES_COLLECTION).delete(row.id)
      await load()
    } catch (e) {
      console.error(e)
      alert("Gagal menghapus kategori")
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500">Katalog</p>
            <h1 className="mt-1 text-2xl font-semibold text-slate-900">Kategori Produk</h1>
            <p className="mt-1 text-sm text-slate-500">
              Daftar, tambah, dan edit kategori. Nilai slug dipakai untuk filter di halaman produk &amp; beranda.
            </p>
          </div>
          <Link
            href="/admin/categories/create"
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            <Plus size={16} />
            Tambah Kategori
          </Link>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <div className="relative min-w-[240px] flex-1">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              placeholder="Cari nama atau slug"
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-slate-400"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500 shadow-sm">
          Memuat kategori...
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="hidden grid-cols-[80px_1.4fr_1fr_0.6fr_0.6fr_1fr] border-b border-slate-200 bg-slate-50 px-6 py-3 text-sm font-medium text-slate-500 lg:grid">
            <div>Gambar</div>
            <div>Nama</div>
            <div>Slug (produk)</div>
            <div>Urutan</div>
            <div>Status</div>
            <div className="text-right">Aksi</div>
          </div>

          {filtered.map((c) => {
            const key = categoryProductKey(c)
            const img = c.image
            return (
              <div
                key={c.id}
                className="grid gap-3 border-b border-slate-100 px-4 py-4 lg:grid-cols-[80px_1.4fr_1fr_0.6fr_0.6fr_1fr] lg:items-center lg:gap-4 lg:px-6"
              >
                <div className="h-14 w-14 overflow-hidden rounded-xl bg-slate-100">
                  {img ? (
                    <img src={pbFile(CATEGORIES_COLLECTION, c.id, img)} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-[10px] text-slate-400">—</div>
                  )}
                </div>
                <div>
                  <p className="font-medium text-slate-800">{c.name_id || "—"}</p>
                  <p className="text-xs text-slate-500">{c.name_en || ""}</p>
                </div>
                <div className="font-mono text-xs text-slate-600">{key}</div>
                <div className="text-sm text-slate-700">{Number(c.sort_order) || 0}</div>
                <div>
                  <span
                    className={`rounded-md px-2 py-1 text-xs font-medium ${
                      c.is_active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {c.is_active ? "Aktif" : "Nonaktif"}
                  </span>
                </div>
                <div className="flex flex-wrap justify-end gap-2">
                  <Link
                    href={`/admin/categories/${c.id}/edit`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
                  >
                    <PencilLine size={14} />
                    Edit
                  </Link>
                  <button
                    type="button"
                    onClick={() => void handleDelete(c)}
                    disabled={deletingId === c.id}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-1.5 text-sm text-rose-600 hover:bg-rose-50 disabled:opacity-60"
                  >
                    {deletingId === c.id ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                    Hapus
                  </button>
                </div>
              </div>
            )
          })}

          {filtered.length === 0 && (
            <div className="px-6 py-10 text-center text-sm text-slate-500">
              Belum ada kategori. Buat di PocketBase atau klik Tambah Kategori.
            </div>
          )}
        </div>
      )}
    </div>
  )
}
