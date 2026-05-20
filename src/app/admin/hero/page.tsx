"use client"

import { useCallback, useEffect, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import {
  ArrowDown,
  ArrowUp,
  GripVertical,
  ImagePlus,
  Loader2,
  Save,
  Trash2,
} from "lucide-react"
import { adminApiHeaders } from "@/lib/adminFetch"
import {
  HERO_IMAGE_MAX_BYTES,
  HERO_SLIDE_MAX_COUNT,
  heroSlideImageUrl,
  isPocketBaseAdminEnvError,
  type HeroSlideRecord,
} from "@/lib/heroSlides"

const emptyForm = {
  title_id: "",
  title_en: "",
  alt_id: "",
  alt_en: "",
  link_url: "",
  sort_order: "0",
  is_active: true,
  object_position: "50% 50%",
}

export default function AdminHeroSlidesPage() {
  const [slides, setSlides] = useState<HeroSlideRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [setupHint, setSetupHint] = useState("")
  const [savingId, setSavingId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [newImage, setNewImage] = useState<File | null>(null)
  const [newPreview, setNewPreview] = useState("")
  const [form, setForm] = useState(emptyForm)
  const [ensuring, setEnsuring] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setSetupHint("")
    try {
      const res = await fetch("/api/admin/hero-slides", {
        cache: "no-store",
        headers: adminApiHeaders(),
      })
      const data = (await res.json()) as { items?: HeroSlideRecord[]; error?: string }
      if (!res.ok) {
        setSetupHint(
          isPocketBaseAdminEnvError(data.error)
            ? "Tambahkan POCKETBASE_ADMIN_EMAIL dan POCKETBASE_ADMIN_PASSWORD di file .env (sama dengan login superuser PocketBase), lalu restart npm run dev."
            : data.error || "Gagal memuat slide hero.",
        )
        setSlides([])
        return
      }
      setSlides(data.items || [])
    } catch (e) {
      console.error(e)
      setSetupHint("Gagal memuat slide. Pastikan Anda login sebagai admin.")
      setSlides([])
    } finally {
      setLoading(false)
    }
  }, [])

  const runEnsureCollections = async () => {
    setEnsuring(true)
    setSetupHint("")
    try {
      const res = await fetch("/api/admin/pocketbase/ensure-collections", {
        method: "POST",
        headers: adminApiHeaders(),
      })
      const data = (await res.json()) as { ok?: boolean; error?: string; hero_slides?: { ok: boolean; error?: string } }
      if (!res.ok || !data.ok) {
        setSetupHint(data.error || data.hero_slides?.error || "Gagal menyiapkan koleksi.")
        return
      }
      await load()
    } catch (e) {
      console.error(e)
      setSetupHint("Gagal menghubungi API setup.")
    } finally {
      setEnsuring(false)
    }
  }

  useEffect(() => {
    void runEnsureCollections()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setup sekali saat buka halaman
  }, [])

  useEffect(() => {
    if (!newImage) {
      setNewPreview("")
      return
    }
    const url = URL.createObjectURL(newImage)
    setNewPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [newImage])

  const pickImage = (file: File | null) => {
    if (!file) {
      setNewImage(null)
      return
    }
    if (!file.type.startsWith("image/")) {
      alert("Pilih file gambar (JPG, PNG, WebP).")
      return
    }
    if (file.size > HERO_IMAGE_MAX_BYTES) {
      alert(`Ukuran maksimal ${HERO_IMAGE_MAX_BYTES / (1024 * 1024)} MB.`)
      return
    }
    setNewImage(file)
  }

  const handleCreate = async () => {
    if (!newImage) {
      alert("Gambar hero wajib diunggah.")
      return
    }
    if (slides.length >= HERO_SLIDE_MAX_COUNT) {
      alert(`Maksimal ${HERO_SLIDE_MAX_COUNT} slide.`)
      return
    }
    try {
      setCreating(true)
      const data = new FormData()
      data.append("image", newImage)
      data.append("title_id", form.title_id.trim())
      data.append("title_en", form.title_en.trim())
      data.append("alt_id", form.alt_id.trim() || form.title_id.trim())
      data.append("alt_en", form.alt_en.trim() || form.title_en.trim())
      data.append("link_url", form.link_url.trim())
      data.append("sort_order", String(Math.max(0, Number(form.sort_order) || slides.length)))
      data.append("is_active", String(form.is_active))
      data.append("object_position", form.object_position.trim() || "50% 50%")
      const res = await fetch("/api/admin/hero-slides", {
        method: "POST",
        headers: adminApiHeaders(),
        body: data,
      })
      const body = (await res.json()) as { error?: string }
      if (!res.ok) {
        alert(body.error || "Gagal menyimpan slide.")
        return
      }
      setNewImage(null)
      setForm(emptyForm)
      await load()
    } catch (e) {
      console.error(e)
      alert("Gagal menyimpan slide.")
    } finally {
      setCreating(false)
    }
  }

  const patchSlide = async (id: string, payload: Record<string, unknown>) => {
    setSavingId(id)
    try {
      const res = await fetch(`/api/admin/hero-slides/${id}`, {
        method: "PATCH",
        headers: adminApiHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        const body = (await res.json()) as { error?: string }
        alert(body.error || "Gagal memperbarui slide.")
        return
      }
      await load()
    } catch (e) {
      console.error(e)
      alert("Gagal memperbarui slide.")
    } finally {
      setSavingId(null)
    }
  }

  const replaceImage = async (id: string, file: File) => {
    if (!file.type.startsWith("image/")) {
      alert("Pilih file gambar.")
      return
    }
    if (file.size > HERO_IMAGE_MAX_BYTES) {
      alert(`Ukuran maksimal ${HERO_IMAGE_MAX_BYTES / (1024 * 1024)} MB.`)
      return
    }
    setSavingId(id)
    try {
      const data = new FormData()
      data.append("image", file)
      const res = await fetch(`/api/admin/hero-slides/${id}`, {
        method: "PATCH",
        headers: adminApiHeaders(),
        body: data,
      })
      if (!res.ok) {
        const body = (await res.json()) as { error?: string }
        alert(body.error || "Gagal mengganti gambar.")
        return
      }
      await load()
    } catch (e) {
      console.error(e)
      alert("Gagal mengganti gambar.")
    } finally {
      setSavingId(null)
    }
  }

  const deleteSlide = async (id: string) => {
    if (!confirm("Hapus slide hero ini?")) return
    setSavingId(id)
    try {
      const res = await fetch(`/api/admin/hero-slides/${id}`, {
        method: "DELETE",
        headers: adminApiHeaders(),
      })
      if (!res.ok) {
        const body = (await res.json()) as { error?: string }
        alert(body.error || "Gagal menghapus slide.")
        return
      }
      await load()
    } catch (e) {
      console.error(e)
      alert("Gagal menghapus slide.")
    } finally {
      setSavingId(null)
    }
  }

  const moveOrder = async (index: number, dir: -1 | 1) => {
    const target = index + dir
    if (target < 0 || target >= slides.length) return
    const a = slides[index]
    const b = slides[target]
    const orderA = Number(a.sort_order) || index
    const orderB = Number(b.sort_order) || target
    setSavingId(a.id)
    try {
      const headers = adminApiHeaders({ "Content-Type": "application/json" })
      const r1 = await fetch(`/api/admin/hero-slides/${a.id}`, {
        method: "PATCH",
        headers,
        body: JSON.stringify({ sort_order: orderB }),
      })
      const r2 = await fetch(`/api/admin/hero-slides/${b.id}`, {
        method: "PATCH",
        headers,
        body: JSON.stringify({ sort_order: orderA }),
      })
      if (!r1.ok || !r2.ok) {
        alert("Gagal mengubah urutan.")
        return
      }
      await load()
    } catch (e) {
      console.error(e)
      alert("Gagal mengubah urutan.")
    } finally {
      setSavingId(null)
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm sm:px-6">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500">Beranda</p>
        <h1 className="mt-1 text-2xl font-semibold text-slate-900">Hero slider produk</h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-500">
          Unggah gambar lebar (disarankan 1920×800 px atau rasio 21:9). Slide aktif tampil full frame di halaman
          depan. Maks. {HERO_SLIDE_MAX_COUNT} slide.
        </p>
        <p className="mt-2 text-xs text-slate-400">
          Pratinjau toko:{" "}
          <Link href="/" target="_blank" className="font-medium text-sky-700 hover:underline">
            buka beranda ↗
          </Link>
        </p>
      </div>

      {setupHint ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <p>{setupHint}</p>
          <button
            type="button"
            disabled={ensuring}
            onClick={() => void runEnsureCollections()}
            className="mt-3 inline-flex items-center gap-2 rounded-lg bg-amber-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-950 disabled:opacity-50"
          >
            {ensuring ? <Loader2 size={14} className="animate-spin" /> : null}
            Siapkan koleksi otomatis
          </button>
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-4">
          <h2 className="text-sm font-semibold text-slate-800">Slide terpasang ({slides.length})</h2>
          {loading ? (
            <p className="flex items-center gap-2 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              Memuat…
            </p>
          ) : slides.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-10 text-center text-sm text-slate-500">
              Belum ada slide. Tambahkan gambar di panel kanan.
            </p>
          ) : (
            <ul className="space-y-4">
              {slides.map((slide, index) => {
                const img = heroSlideImageUrl(slide)
                const busy = savingId === slide.id
                return (
                  <li
                    key={slide.id}
                    className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                  >
                    <div className="relative aspect-[21/9] max-h-48 w-full bg-slate-100">
                      {img ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={img} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full items-center justify-center text-xs text-slate-400">
                          Tanpa gambar
                        </div>
                      )}
                      <span className="absolute left-3 top-3 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                        #{index + 1}
                      </span>
                    </div>
                    <div className="space-y-3 p-4">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <input
                          className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                          placeholder="Judul overlay (ID)"
                          defaultValue={slide.title_id || ""}
                          onBlur={(e) => {
                            if (e.target.value !== (slide.title_id || "")) {
                              void patchSlide(slide.id, { title_id: e.target.value.trim() })
                            }
                          }}
                        />
                        <input
                          className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                          placeholder="Judul overlay (EN)"
                          defaultValue={slide.title_en || ""}
                          onBlur={(e) => {
                            if (e.target.value !== (slide.title_en || "")) {
                              void patchSlide(slide.id, { title_en: e.target.value.trim() })
                            }
                          }}
                        />
                        <input
                          className="rounded-xl border border-slate-200 px-3 py-2 text-sm sm:col-span-2"
                          placeholder="Link saat diklik (opsional), contoh: /products"
                          defaultValue={slide.link_url || ""}
                          onBlur={(e) => {
                            if (e.target.value !== (slide.link_url || "")) {
                              void patchSlide(slide.id, { link_url: e.target.value.trim() })
                            }
                          }}
                        />
                        <input
                          className="rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm"
                          placeholder="object-position, mis. 50% 40%"
                          defaultValue={slide.object_position || "50% 50%"}
                          onBlur={(e) => {
                            if (e.target.value !== (slide.object_position || "50% 50%")) {
                              void patchSlide(slide.id, { object_position: e.target.value.trim() || "50% 50%" })
                            }
                          }}
                        />
                        <label className="flex items-center gap-2 text-sm text-slate-700">
                          <input
                            type="checkbox"
                            checked={Boolean(slide.is_active)}
                            disabled={busy}
                            onChange={(e) => void patchSlide(slide.id, { is_active: e.target.checked })}
                          />
                          Aktif di beranda
                        </label>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
                          <ImagePlus size={14} />
                          Ganti gambar
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            disabled={busy}
                            onChange={(e) => {
                              const f = e.target.files?.[0]
                              if (f) void replaceImage(slide.id, f)
                              e.target.value = ""
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          disabled={busy || index === 0}
                          onClick={() => void moveOrder(index, -1)}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-2 text-xs disabled:opacity-40"
                        >
                          <ArrowUp size={14} />
                          Naik
                        </button>
                        <button
                          type="button"
                          disabled={busy || index === slides.length - 1}
                          onClick={() => void moveOrder(index, 1)}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-2 text-xs disabled:opacity-40"
                        >
                          <ArrowDown size={14} />
                          Turun
                        </button>
                        <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                          <GripVertical size={14} />
                          urutan {Number(slide.sort_order) || index}
                        </span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void deleteSlide(slide.id)}
                          className="ml-auto inline-flex items-center gap-1 rounded-xl border border-red-200 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-40"
                        >
                          {busy ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                          Hapus
                        </button>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div className="h-fit space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm xl:sticky xl:top-6">
          <h2 className="font-semibold text-slate-900">Tambah slide</h2>
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 px-4 py-8 text-sm text-slate-500 hover:bg-slate-50">
            {newPreview ? (
              <div className="relative aspect-[21/9] w-full overflow-hidden rounded-lg">
                <Image src={newPreview} alt="" fill className="object-cover" unoptimized />
              </div>
            ) : (
              <>
                <ImagePlus size={28} />
                <span>Gambar hero (wajib)</span>
                <span className="text-xs text-slate-400">JPG / PNG / WebP · max 8 MB · lebar 1920px+</span>
              </>
            )}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => pickImage(e.target.files?.[0] ?? null)}
            />
          </label>
          <input
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            placeholder="Judul overlay (ID)"
            value={form.title_id}
            onChange={(e) => setForm((f) => ({ ...f, title_id: e.target.value }))}
          />
          <input
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            placeholder="Judul overlay (EN)"
            value={form.title_en}
            onChange={(e) => setForm((f) => ({ ...f, title_en: e.target.value }))}
          />
          <input
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            placeholder="Alt teks aksesibilitas (ID)"
            value={form.alt_id}
            onChange={(e) => setForm((f) => ({ ...f, alt_id: e.target.value }))}
          />
          <input
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            placeholder="Alt text (EN)"
            value={form.alt_en}
            onChange={(e) => setForm((f) => ({ ...f, alt_en: e.target.value }))}
          />
          <input
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            placeholder="Link (opsional)"
            value={form.link_url}
            onChange={(e) => setForm((f) => ({ ...f, link_url: e.target.value }))}
          />
          <input
            className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm"
            placeholder="Posisi crop (object-position)"
            value={form.object_position}
            onChange={(e) => setForm((f) => ({ ...f, object_position: e.target.value }))}
          />
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
            />
            Langsung aktif di beranda
          </label>
          <button
            type="button"
            disabled={creating || !newImage}
            onClick={() => void handleCreate()}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 py-3 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {creating ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
            Simpan slide
          </button>
        </div>
      </div>
    </div>
  )
}
