"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, ImagePlus, Loader2, Save } from "lucide-react"
import { CATEGORIES_COLLECTION, slugifyCategoryKey } from "@/lib/categories"
import { pb } from "@/lib/pocketbase"

export default function CreateCategoryPage() {
  const router = useRouter()
  const [saving, setSaving] = useState(false)
  const [nameId, setNameId] = useState("")
  const [nameEn, setNameEn] = useState("")
  const [slug, setSlug] = useState("")
  const [slugTouched, setSlugTouched] = useState(false)
  const [sortOrder, setSortOrder] = useState("0")
  const [isActive, setIsActive] = useState(true)
  const [image, setImage] = useState<File | null>(null)

  const derivedSlug = useMemo(() => slugifyCategoryKey(nameId), [nameId])

  const effectiveSlug = slug.trim() ? slug.trim().toLowerCase() : derivedSlug

  const syncSlugFromName = () => {
    if (!slugTouched) setSlug(derivedSlug)
  }

  const handleSubmit = async () => {
    if (!nameId.trim()) {
      alert("Nama (ID) wajib diisi")
      return
    }
    const s = effectiveSlug
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s)) {
      alert("Slug hanya huruf kecil, angka, dan tanda hubung (contoh: fashion-wanita)")
      return
    }
    try {
      setSaving(true)
      const form = new FormData()
      form.append("name_id", nameId.trim())
      form.append("name_en", nameEn.trim())
      form.append("slug", s)
      form.append("sort_order", String(Math.max(0, Number(sortOrder) || 0)))
      form.append("is_active", String(isActive))
      if (image) form.append("image", image)
      await pb.collection(CATEGORIES_COLLECTION).create(form)
      router.push("/admin/categories")
    } catch (e) {
      console.error(e)
      alert("Gagal menyimpan. Periksa koleksi \"categories\" dan pastikan field slug unik.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500">Kategori</p>
            <h1 className="mt-1 text-2xl font-semibold text-slate-900">Tambah Kategori</h1>
            <p className="mt-1 text-sm text-slate-500">Slug dipakai menyimpan field category pada produk untuk filter.</p>
          </div>
          <Link
            href="/admin/categories"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft size={16} />
            Kembali
          </Link>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-slate-900">Informasi</h2>
          <input
            placeholder="Nama kategori (Bahasa Indonesia) *"
            className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
            value={nameId}
            onChange={(e) => setNameId(e.target.value)}
            onBlur={() => syncSlugFromName()}
          />
          <input
            placeholder="Category name (English)"
            className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
            value={nameEn}
            onChange={(e) => setNameEn(e.target.value)}
          />
          <div>
            <input
              placeholder="Slug unik * (otomatis dari nama ID)"
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 font-mono text-sm outline-none focus:border-slate-400"
              value={slugTouched ? slug : derivedSlug || slug}
              onChange={(e) => {
                setSlugTouched(true)
                setSlug(slugifyCategoryKey(e.target.value))
              }}
            />
            <p className="mt-1 text-xs text-slate-500">Disimpan sebagai products.category untuk filter konsisten.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-medium text-slate-600">Urutan tampil</label>
              <input
                type="number"
                min={0}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
              />
            </div>
            <div className="flex items-end">
              <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
                Aktif di toko &amp; beranda
              </label>
            </div>
          </div>
        </div>

        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-slate-900">Gambar (opsional)</h2>
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 px-4 py-8 text-sm text-slate-500 hover:bg-slate-50">
            <ImagePlus size={28} />
            <span>Unggah gambar banner kategori</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => setImage(e.target.files?.[0] ?? null)}
            />
          </label>
          {image && <p className="text-xs text-slate-600">Dipilih: {image.name}</p>}
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSubmit()}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 py-3 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {saving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
            Simpan
          </button>
        </div>
      </div>
    </div>
  )
}
