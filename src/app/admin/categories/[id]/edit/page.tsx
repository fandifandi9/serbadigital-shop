"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { ArrowLeft, ImagePlus, Loader2, Save, Trash2 } from "lucide-react"
import { CATEGORIES_COLLECTION, slugifyCategoryKey, categoryProductKey, type CategoryRecord } from "@/lib/categories"
import { pbFile } from "@/lib/pbImage"
import { pb } from "@/lib/pocketbase"

export default function EditCategoryPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [nameId, setNameId] = useState("")
  const [nameEn, setNameEn] = useState("")
  const [slug, setSlug] = useState("")
  const [sortOrder, setSortOrder] = useState("0")
  const [isActive, setIsActive] = useState(true)
  const [existingImage, setExistingImage] = useState<string | null>(null)
  const [removeImage, setRemoveImage] = useState(false)
  const [newImage, setNewImage] = useState<File | null>(null)

  useEffect(() => {
    const id = params?.id
    if (!id) return
    ;(async () => {
      try {
        const c = await pb.collection(CATEGORIES_COLLECTION).getOne<CategoryRecord>(id)
        setNameId(c.name_id || "")
        setNameEn(c.name_en || "")
        setSlug((c.slug || categoryProductKey(c)).trim())
        setSortOrder(String(c.sort_order ?? 0))
        setIsActive(Boolean(c.is_active))
        setExistingImage(typeof c.image === "string" && c.image ? c.image : null)
        setRemoveImage(false)
        setNewImage(null)
      } catch (e) {
        console.error(e)
        alert("Kategori tidak ditemukan")
        router.push("/admin/categories")
      } finally {
        setLoading(false)
      }
    })()
  }, [params?.id, router])

  const handleSubmit = async () => {
    const id = params?.id
    if (!id) return
    if (!nameId.trim()) {
      alert("Nama (ID) wajib diisi")
      return
    }
    const s = slug.trim().toLowerCase() || slugifyCategoryKey(nameId)
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s)) {
      alert("Slug hanya huruf kecil, angka, dan tanda hubung")
      return
    }
    try {
      setSaving(true)
      if (removeImage && existingImage && !newImage) {
        await pb.collection(CATEGORIES_COLLECTION).update(id, { "image-": "" } as Record<string, unknown>)
      }
      const form = new FormData()
      form.append("name_id", nameId.trim())
      form.append("name_en", nameEn.trim())
      form.append("slug", s)
      form.append("sort_order", String(Math.max(0, Number(sortOrder) || 0)))
      form.append("is_active", String(isActive))
      if (newImage) form.append("image", newImage)
      await pb.collection(CATEGORIES_COLLECTION).update(id, form)
      router.push("/admin/categories")
    } catch (e) {
      console.error(e)
      alert("Gagal menyimpan. Jika Anda mengubah slug, sesuaikan produk secara massal atau biarkan konsisten dengan data lama.")
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500 shadow-sm">Memuat...</div>
    )
  }

  const id = params!.id!

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500">Kategori</p>
            <h1 className="mt-1 text-2xl font-semibold text-slate-900">Edit Kategori</h1>
            <p className="mt-1 text-sm text-slate-500">
              Mengubah slug akan memutus penaut ke produk lama sampai Anda memperbarui field category produk tersebut.
            </p>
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
          />
          <input
            placeholder="Category name (English)"
            className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
            value={nameEn}
            onChange={(e) => setNameEn(e.target.value)}
          />
          <div>
            <label className="text-xs font-medium text-slate-600">Slug (nilai pada produk.category)</label>
            <input
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 font-mono text-sm outline-none focus:border-slate-400"
              value={slug}
              onChange={(e) => setSlug(slugifyCategoryKey(e.target.value))}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-medium text-slate-600">Urutan</label>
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
                Aktif
              </label>
            </div>
          </div>
        </div>

        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-slate-900">Gambar</h2>
          {existingImage && !removeImage && !newImage && (
            <div className="relative inline-block">
              <img src={pbFile(CATEGORIES_COLLECTION, id, existingImage)} alt="" className="h-32 w-auto max-w-full rounded-xl object-cover" />
              <button
                type="button"
                onClick={() => setRemoveImage(true)}
                className="absolute -right-2 -top-2 inline-flex h-8 w-8 items-center justify-center rounded-full bg-slate-900 text-white"
                aria-label="Hapus gambar"
              >
                <Trash2 size={14} />
              </button>
            </div>
          )}
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 px-4 py-8 text-sm text-slate-500 hover:bg-slate-50">
            <ImagePlus size={28} />
            <span>Ganti gambar</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                setNewImage(e.target.files?.[0] ?? null)
                setRemoveImage(false)
              }}
            />
          </label>
          {newImage && <p className="text-xs text-slate-600">Baru: {newImage.name}</p>}
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSubmit()}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 py-3 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {saving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
            Simpan perubahan
          </button>
        </div>
      </div>
    </div>
  )
}
