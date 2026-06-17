"use client"

import { useEffect, useMemo, useState, type ReactNode } from "react"
import type { CategoryRecord } from "@/lib/categories"
import { categoryLangLabel, categoryProductKey, fetchActiveCategoriesSorted } from "@/lib/categories"
import { LOW_STOCK_MAX_UNITS, availabilityFromUnits, availabilityLabel } from "@/lib/productAvailability"
import {
  type ListingStatus,
  type ProductSpecRow,
  isActiveFromListingStatus,
  stringifyProductSpecs,
} from "@/lib/productSpecs"
import { pb } from "@/lib/pocketbase"
import { useRouter } from "next/navigation"
import AdminStickySaveBar from "@/components/admin/AdminStickySaveBar"
import { ProductGallerySlotEmptyHint } from "@/components/admin/ProductGallerySlotHint"
import Link from "next/link"
import { ArrowLeft, ImagePlus, Loader2, Save, Trash2 } from "lucide-react"

type CreateProductForm = {
  name_id: string
  name_en: string
  description_id: string
  description_en: string
  video_url: string
  price: string
  compare_price: string
  stock: string
  sku: string
  category: string
  brand: string
  weight: string
  listing_status: ListingStatus
  preorder_eta_id: string
  preorder_eta_en: string
  condition: "new" | "used"
  specs: ProductSpecRow[]
  use_variants: boolean
  variants: {
    name: string
    value: string
    sku_varian: string
    compare_price_varian: string
    price_varian: string
    weight_varian: string
    stock: string
    image?: string
  }[]
  label: string[]
}

const LABEL_OPTIONS = [
  { value: "best_seller", label: "Best Seller" },
  { value: "new", label: "New" },
  { value: "promo", label: "Promo" },
  { value: "exclusive", label: "Exclusive" },
]

const IMAGE_SLOT_COUNT = 5
/** Batas unggah mentah per file (sebelum konversi WebP di browser) — hindari beban memori & waktu proses. */
const MAX_RAW_IMAGE_BYTES = 12 * 1024 * 1024

function convertFileToWebp(file: File, maxImageMp: number, maxImageSide: number): Promise<File> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const reader = new FileReader()
    reader.onload = () => {
      img.src = String(reader.result)
    }
    img.onload = () => {
      const scaleByMp = Math.min(1, Math.sqrt((maxImageMp * 1_000_000) / Math.max(1, img.width * img.height)))
      const scaleBySide = Math.min(1, maxImageSide / Math.max(img.width, img.height))
      const scale = Math.min(scaleByMp, scaleBySide)
      const canvas = document.createElement("canvas")
      canvas.width = Math.max(1, Math.round(img.width * scale))
      canvas.height = Math.max(1, Math.round(img.height * scale))
      const ctx = canvas.getContext("2d")
      if (!ctx) {
        reject(new Error("Canvas context unavailable"))
        return
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error("Convert webp gagal"))
            return
          }
          const baseName = file.name.replace(/\.[^/.]+$/, "")
          resolve(new File([blob], `${baseName}.webp`, { type: "image/webp" }))
        },
        "image/webp",
        0.9
      )
    }
    img.onerror = () => reject(new Error("File gambar tidak valid"))
    reader.onerror = () => reject(new Error("Gagal baca file"))
    reader.readAsDataURL(file)
  })
}

function AdminField({
  label,
  hint,
  required,
  children,
}: {
  label: string
  hint?: string
  required?: boolean
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-semibold text-slate-800">
        {label}
        {required ? <span className="font-normal text-rose-600"> *</span> : null}
      </span>
      {hint ? <p className="text-[11px] leading-snug text-slate-500">{hint}</p> : null}
      {children}
    </div>
  )
}

export default function CreateProductPage() {
  const MAX_IMAGE_MP = 2
  const MAX_IMAGE_SIDE = 1800
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const [form, setForm] = useState<CreateProductForm>({
    name_id: "",
    name_en: "",
    description_id: "",
    description_en: "",
    video_url: "",
    price: "",
    compare_price: "",
    stock: "",
    sku: "",
    category: "",
    brand: "",
    weight: "",
    listing_status: "active",
    preorder_eta_id: "",
    preorder_eta_en: "",
    condition: "new",
    specs: [],
    use_variants: false,
    variants: [],
    label: [],
  })

  const [imageSlots, setImageSlots] = useState<(File | null)[]>(() =>
    Array.from({ length: IMAGE_SLOT_COUNT }, () => null)
  )
  const [categoryRows, setCategoryRows] = useState<CategoryRecord[]>([])

  const parseNumber = (value: string) => Number((value || "").replaceAll(".", "")) || 0
  const formatNumber = (value: string | number) => {
    const raw = String(value ?? "").replaceAll(".", "").replace(/\D/g, "")
    if (!raw) return ""
    return Number(raw).toLocaleString("id-ID")
  }

  useEffect(() => {
    void fetchActiveCategoriesSorted().then(setCategoryRows).catch(() => setCategoryRows([]))
  }, [])

  const priceNum = parseNumber(form.price)
  const compareNum = parseNumber(form.compare_price)
  const stockNum = Math.max(0, parseNumber(form.stock))
  const useVariants = form.use_variants
  const hasDiscount = compareNum > priceNum && priceNum > 0
  const discountPct = hasDiscount ? Math.round(((compareNum - priceNum) / compareNum) * 100) : 0
  const previewVariantRow =
    form.variants.find(
      (v) =>
        v.name.trim() &&
        v.value.trim() &&
        parseNumber(v.compare_price_varian) > parseNumber(v.price_varian) &&
        parseNumber(v.price_varian) > 0,
    ) || form.variants.find((v) => v.name.trim() && v.value.trim())
  const hasVariantDiscountPreview =
    useVariants &&
    !!previewVariantRow &&
    parseNumber(previewVariantRow.compare_price_varian) > parseNumber(previewVariantRow.price_varian) &&
    parseNumber(previewVariantRow.price_varian) > 0
  const showStrikePreview = !useVariants ? hasDiscount : hasVariantDiscountPreview
  const strikePreviewRp = !useVariants
    ? compareNum
    : previewVariantRow
      ? parseNumber(previewVariantRow.compare_price_varian)
      : 0

  const previewListingLabel = useMemo(() => {
    if (form.listing_status === "inactive") return "Nonaktif"
    if (form.listing_status === "preorder") return "Preorder"
    return "Aktif"
  }, [form.listing_status])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target
    const numericFields = ["price", "compare_price", "stock", "weight"]
    const nextValue = numericFields.includes(name) ? formatNumber(value) : value
    setForm((prev) => ({
      ...prev,
      [name]: nextValue,
    }))
  }

  const updateVariant = (
    index: number,
    key: "name" | "value" | "sku_varian" | "compare_price_varian" | "price_varian" | "weight_varian" | "stock",
    value: string
  ) => {
    const numericKeys = ["compare_price_varian", "price_varian", "weight_varian", "stock"]
    const nextValue = numericKeys.includes(key) ? formatNumber(value) : value
    setForm((prev) => ({
      ...prev,
      variants: prev.variants.map((item, i) =>
        i === index
          ? {
              ...item,
              [key]: nextValue,
            }
          : item
      ),
    }))
  }

  const addSpecRow = () => {
    setForm((prev) => ({
      ...prev,
      specs: [...prev.specs, { label_id: "", label_en: "", value_id: "", value_en: "" }],
    }))
  }

  const removeSpecRow = (index: number) => {
    setForm((prev) => ({
      ...prev,
      specs: prev.specs.filter((_, i) => i !== index),
    }))
  }

  const updateSpecRow = (index: number, key: keyof ProductSpecRow, value: string) => {
    setForm((prev) => ({
      ...prev,
      specs: prev.specs.map((row, i) => (i === index ? { ...row, [key]: value } : row)),
    }))
  }

  const addVariant = () => {
    setForm((prev) => ({
      ...prev,
      variants: [
        ...prev.variants,
        {
          name: "",
          value: "",
          sku_varian: "",
          compare_price_varian: "",
          price_varian: "",
          weight_varian: "",
          stock: "0",
          image: "",
        },
      ],
    }))
  }

  const removeVariant = (index: number) => {
    setForm((prev) => ({
      ...prev,
      variants: prev.variants.filter((_, i) => i !== index),
    }))
  }

  const handleVariantImage = async (index: number, file?: File) => {
    if (!file) return
    if (file.size > MAX_RAW_IMAGE_BYTES) {
      alert("File gambar varian terlalu besar (maks. 12 MB). Perkecil atau kompresi dulu.")
      return
    }
    try {
      const webp = await convertFileToWebp(file, MAX_IMAGE_MP, MAX_IMAGE_SIDE)
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const r = new FileReader()
        r.onload = () => resolve(String(r.result))
        r.onerror = () => reject(new Error("read"))
        r.readAsDataURL(webp)
      })
      setForm((prev) => ({
        ...prev,
        variants: prev.variants.map((variant, i) =>
          i === index ? { ...variant, image: dataUrl } : variant
        ),
      }))
    } catch {
      alert("Gagal memproses gambar varian.")
    }
  }

  const setSlotImageFromFile = async (slotIndex: number, file: File | null) => {
    if (!file) {
      setImageSlots((prev) => {
        const next = [...prev]
        next[slotIndex] = null
        return next
      })
      return
    }
    if (file.size > MAX_RAW_IMAGE_BYTES) {
      alert("File terlalu besar (maks. 12 MB per foto). Kompresi atau perkecil resolusi lalu coba lagi.")
      return
    }
    try {
      const webp = await convertFileToWebp(file, MAX_IMAGE_MP, MAX_IMAGE_SIDE)
      setImageSlots((prev) => {
        const next = [...prev]
        next[slotIndex] = webp
        return next
      })
    } catch {
      alert("Gagal memproses gambar. Pastikan file gambar valid.")
    }
  }

  const validateForm = () => {
    const validVariants = form.variants.filter((v) => v.name.trim() && v.value.trim())
    if (!form.name_id.trim()) return "Nama produk (Indonesia) wajib diisi"
    if (!form.category.trim()) return "Kategori wajib diisi"
    if (!form.brand.trim()) return "Brand wajib diisi"
    if (!useVariants && priceNum <= 0) return "Harga harus lebih dari 0"
    if (!useVariants && compareNum > 0 && compareNum < priceNum) return "Harga coret harus lebih besar dari harga utama"
    if (useVariants) {
      if (validVariants.length === 0) return "Minimal isi 1 varian dengan nama dan nilai"
      const hasInvalidPrice = validVariants.some((v) => parseNumber(v.price_varian) <= 0)
      if (hasInvalidPrice) return "Harga jual varian harus lebih dari 0"
      for (const v of validVariants) {
        const cp = parseNumber(v.compare_price_varian)
        const sp = parseNumber(v.price_varian)
        if (cp > 0 && cp <= sp) return "Harga coret varian harus lebih besar dari harga jual (per varian)"
      }
      if (validVariants.some((v) => parseNumber(v.stock) < 0)) return "Inventaris varian tidak boleh minus"
    } else {
      if (stockNum < 0) return "Inventaris tidak boleh minus"
    }
    const galleryCount = imageSlots.filter(Boolean).length
    if (galleryCount === 0) return "Minimal isi 1 gambar pada kotak foto (slot 1–5)"
    if (form.listing_status === "preorder" && !form.preorder_eta_id.trim()) {
      return "Preorder: isi estimasi waktu (Bahasa Indonesia) wajib diisi."
    }
    return ""
  }

  const handleSubmit = async () => {
    const validationMessage = validateForm()
    if (validationMessage) {
      setError(validationMessage)
      return
    }

    try {
      setError("")
      setLoading(true)

      const data = new FormData()

      data.append("name_id", form.name_id.trim())
      data.append("name_en", form.name_en.trim())
      data.append("description_id", form.description_id.trim())
      data.append("description_en", form.description_en.trim())
      data.append("video_url", form.video_url.trim())
      const validVariants = form.variants.filter((v) => v.name.trim() && v.value.trim())
      const firstVariant = validVariants[0]
      const totalVariantStock = validVariants.reduce((acc, variant) => acc + Math.max(0, parseNumber(variant.stock)), 0)
      const effectivePrice = useVariants ? Math.max(0, parseNumber(firstVariant?.price_varian || "0")) : priceNum
      const effectiveWeight = useVariants ? Math.max(0, parseNumber(firstVariant?.weight_varian || "0")) : Math.max(0, parseNumber(form.weight))
      const effectiveSku = useVariants ? (firstVariant?.sku_varian?.trim() || form.sku.trim()) : form.sku.trim()
      const effectiveStock = useVariants ? totalVariantStock : stockNum
      const maxVariantCompare = useVariants
        ? Math.max(0, ...validVariants.map((v) => parseNumber(v.compare_price_varian)))
        : 0

      const galleryFiles = imageSlots.filter((f): f is File => f !== null)

      data.append("sku", effectiveSku)
      data.append("category", form.category.trim())
      data.append("brand", form.brand.trim())
      data.append("price", String(effectivePrice))
      data.append("compare_price", String(useVariants ? maxVariantCompare : compareNum))
      data.append("stock", String(effectiveStock))
      data.append("weight", String(effectiveWeight))
      data.append("rating", "0")
      data.append("rating_avg", "0")
      data.append("rating_count", "0")
      data.append("condition", form.condition)
      data.append("listing_status", form.listing_status)
      data.append("preorder_eta_id", form.preorder_eta_id.trim())
      data.append("preorder_eta_en", form.preorder_eta_en.trim())
      data.append("specs_json", stringifyProductSpecs(form.specs))
      data.append("is_active", String(isActiveFromListingStatus(form.listing_status)))
      ;(form.label || []).forEach((value) => data.append("label", value))
      galleryFiles.forEach((img) => {
        data.append("image", img)
      })

      const created = await pb.collection("products").create(data)

      const dataUrlToFile = (dataUrl: string, filename: string) => {
        const [meta, content] = dataUrl.split(",")
        const mime = meta.match(/data:(.*?);base64/)?.[1] || "image/webp"
        const binary = atob(content || "")
        const arr = new Uint8Array(binary.length)
        for (let i = 0; i < binary.length; i++) arr[i] = binary.charCodeAt(i)
        return new File([arr], filename, { type: mime })
      }

      for (let i = 0; i < (useVariants ? validVariants.length : 0); i++) {
        const variant = validVariants[i]
        const variantForm = new FormData()
        variantForm.append("product_id", created.id)
        variantForm.append("name", variant.name.trim())
        variantForm.append("value", variant.value.trim())
        variantForm.append("sku_varian", variant.sku_varian.trim())
        variantForm.append("price_varian", String(parseNumber(variant.price_varian)))
        variantForm.append("compare_price_varian", String(Math.max(0, parseNumber(variant.compare_price_varian))))
        variantForm.append("weight_varian", String(parseNumber(variant.weight_varian)))
        variantForm.append("stock", String(Math.max(0, parseNumber(variant.stock))))
        variantForm.append("sort_order", String(i + 1))
        variantForm.append("is_active", "true")
        if (variant.image?.startsWith("data:image/")) {
          variantForm.append("image", dataUrlToFile(variant.image, `variant-${i + 1}.webp`))
        }
        await pb.collection("product_variants").create(variantForm)
      }

      alert("Produk berhasil ditambahkan ✅")
      router.push("/admin/products")
    } catch (err) {
      console.error("CREATE PRODUCT ERROR:", err)
      alert("Gagal tambah produk ❌")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500">Produk</p>
            <h1 className="mt-1 text-2xl font-semibold text-slate-900">Tambah Produk</h1>
            <p className="mt-1 text-sm text-slate-500">
              Isi data produk agar langsung cocok ditampilkan di homepage dan halaman produk.
            </p>
          </div>
          <Link
            href="/admin/products"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft size={16} />
            Kembali ke daftar
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-1 text-sm font-semibold text-slate-900">1. Foto produk (hingga 5 slot)</h2>
            <AdminField
              label="Galeri foto"
              required
              hint="Minimal satu slot. Di toko foto utama 4:5 — unggah rasio sama (mis. 1200×1500) agar tidak ter-crop. JPG/PNG/WebP → WebP (max 2MP) saat simpan. Klik kotak untuk pilih/ganti."
            >
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                {imageSlots.map((file, idx) => (
                  <div
                    key={idx}
                    className="group relative aspect-square overflow-hidden rounded-xl border-2 border-dashed border-slate-200 bg-slate-50"
                  >
                    <label className="flex h-full w-full cursor-pointer flex-col items-center justify-center p-1">
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0]
                          if (f) void setSlotImageFromFile(idx, f)
                          e.target.value = ""
                        }}
                      />
                      {file ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={URL.createObjectURL(file)}
                          alt={`Foto ${idx + 1}`}
                          className="absolute inset-0 h-full w-full object-cover"
                        />
                      ) : (
                        <>
                          <ImagePlus className="h-5 w-5 shrink-0 text-slate-400 sm:h-6 sm:w-6" />
                          <span className="mt-0.5 text-center text-[10px] font-medium text-slate-500">Slot {idx + 1}</span>
                          <ProductGallerySlotEmptyHint />
                        </>
                      )}
                    </label>
                    {file ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault()
                          void setSlotImageFromFile(idx, null)
                        }}
                        className="absolute right-1 top-1 z-10 inline-flex h-7 w-7 items-center justify-center rounded-full bg-slate-900 text-white shadow hover:bg-slate-800"
                        aria-label={`Hapus foto slot ${idx + 1}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
            </AdminField>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-4 text-sm font-semibold text-slate-900">2. Judul produk</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <AdminField label="Judul (Indonesia)" required hint="Judul utama di katalog.">
                <input
                  name="name_id"
                  placeholder="Contoh: Sepatu running pria"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                  value={form.name_id}
                  onChange={handleChange}
                />
              </AdminField>
              <AdminField label="Judul (English)" hint="Opsional — untuk tampilan EN.">
                <input
                  name="name_en"
                  placeholder="Men’s running shoes"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                  value={form.name_en}
                  onChange={handleChange}
                />
              </AdminField>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-4 text-sm font-semibold text-slate-900">3. Deskripsi</h2>
            <div className="grid gap-4">
              <AdminField label="Deskripsi (Indonesia)" hint="Bahan, ukuran, garansi, isi paket, dll.">
                <textarea
                  name="description_id"
                  placeholder="Jelaskan produk untuk pembeli bahasa Indonesia."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                  rows={4}
                  value={form.description_id}
                  onChange={handleChange}
                />
              </AdminField>
              <AdminField label="Description (English)" hint="Opsional.">
                <textarea
                  name="description_en"
                  placeholder="Materials, sizing, warranty, etc."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                  rows={4}
                  value={form.description_en}
                  onChange={handleChange}
                />
              </AdminField>
              <AdminField label="Video YouTube" hint="Link video YouTube produk (opsional). Contoh: https://www.youtube.com/watch?v=xxxxx">
                <input
                  name="video_url"
                  value={form.video_url}
                  onChange={handleChange}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                />
              </AdminField>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-4 text-sm font-semibold text-slate-900">Brand</h2>
            <AdminField label="Brand / merek" required hint="Teks brand di kartu produk. Kategori diatur di panel kanan.">
              <input
                name="brand"
                placeholder="Contoh: Serbadigital"
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                value={form.brand}
                onChange={handleChange}
              />
            </AdminField>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-3 text-sm font-semibold text-slate-900">4. Varian produk</h2>
            <p className="mb-4 text-xs text-slate-500">
              Default: <b>tanpa varian</b> — SKU, berat, harga, dan inventaris diisi sentral (tanpa gambar per varian). Aktifkan{" "}
              <b>Ya</b> untuk paket/warna/ukuran: tiap varian punya SKU, berat, harga coret &amp; harga jual, inventaris, dan satu foto contoh
              (WebP).
            </p>
            <div className="flex flex-wrap gap-6 text-sm font-medium text-slate-800">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 has-[:checked]:border-slate-900 has-[:checked]:bg-slate-900 has-[:checked]:text-white">
                <input
                  type="radio"
                  checked={!useVariants}
                  onChange={() => setForm((prev) => ({ ...prev, use_variants: false }))}
                />
                Tidak (sentral)
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 has-[:checked]:border-emerald-700 has-[:checked]:bg-emerald-600 has-[:checked]:text-white">
                <input
                  type="radio"
                  checked={useVariants}
                  onChange={() => setForm((prev) => ({ ...prev, use_variants: true }))}
                />
                Ya (per varian)
              </label>
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
              Inventaris memakai angka internal; pembeli melihat status <b>Habis</b> / <b>Menipis</b> (1–{LOW_STOCK_MAX_UNITS}) /{" "}
              <b>Tersedia</b> (&gt;{LOW_STOCK_MAX_UNITS}). Untuk varian, tambahkan field angka{" "}
              <code className="rounded bg-slate-100 px-1">compare_price_varian</code> di koleksi{" "}
              <code className="rounded bg-slate-100 px-1">product_variants</code> di PocketBase bila belum ada.
            </p>
          </div>

          {!useVariants && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-4 text-sm font-semibold text-slate-900">Harga &amp; inventaris (sentral)</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <AdminField label="SKU" hint="Opsional. Kode internal / etalase.">
                  <input
                    name="sku"
                    placeholder="SB-PRD-001"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                    value={form.sku}
                    onChange={handleChange}
                  />
                </AdminField>
                <AdminField label="Berat (gram)" hint="Untuk perhitungan ongkir.">
                  <input
                    name="weight"
                    placeholder="500"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                    value={form.weight}
                    onChange={handleChange}
                  />
                </AdminField>
                <AdminField label="Harga coret" hint="Harga sebelum diskon; 0 jika tidak ada promo.">
                  <input
                    name="compare_price"
                    placeholder="200.000"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                    value={form.compare_price}
                    onChange={handleChange}
                  />
                </AdminField>
                <AdminField label="Harga jual (tampil)" required hint="Harga utama yang dibayar pembeli.">
                  <input
                    name="price"
                    placeholder="150.000"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                    value={form.price}
                    onChange={handleChange}
                  />
                </AdminField>
                <AdminField
                  label="Inventaris (unit internal)"
                  hint={`Checkout & stok. Tampilan: 0 = Habis; 1–${LOW_STOCK_MAX_UNITS} = Menipis; &gt;${LOW_STOCK_MAX_UNITS} = Tersedia.`}
                  required
                >
                  <input
                    name="stock"
                    placeholder="25"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                    value={form.stock}
                    onChange={handleChange}
                  />
                </AdminField>
              </div>
              {hasDiscount && (
                <p className="mt-3 text-sm font-medium text-emerald-600">Diskon tampil: {discountPct}%</p>
              )}
            </div>
          )}

          {useVariants && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-semibold text-slate-900">Detail varian</h2>
              <button
                type="button"
                onClick={addVariant}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                + Tambah Varian
              </button>
            </div>
            <p className="mb-3 text-xs text-slate-500">
              Fleksibel: bisa warna, tipe, ukuran, atau atribut lain.
            </p>

            <div className="space-y-3">
              {form.variants.map((variant, index) => (
                <div key={index} className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-700">Varian #{index + 1}</span>
                    <button
                      type="button"
                      onClick={() => removeVariant(index)}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-1.5 text-xs text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 size={14} />
                      Hapus varian
                    </button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <AdminField label="Atribut" hint='Contoh kata "Warna","Ukuran".'>
                      <input
                        value={variant.name}
                        onChange={(e) => updateVariant(index, "name", e.target.value)}
                        placeholder="Warna"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-400"
                      />
                    </AdminField>
                    <AdminField label="Nilai" hint="Contoh: Merah / 42 / 256GB">
                      <input
                        value={variant.value}
                        onChange={(e) => updateVariant(index, "value", e.target.value)}
                        placeholder="Merah"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-400"
                      />
                    </AdminField>
                    <AdminField label="SKU varian" hint="Opsional; kode per kombinasi.">
                      <input
                        value={variant.sku_varian}
                        onChange={(e) => updateVariant(index, "sku_varian", e.target.value)}
                        placeholder="SB-SEP-001-MRH"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-400"
                      />
                    </AdminField>
                    <AdminField label="Berat varian (gram)" hint="Berat satu unit varian ini.">
                      <input
                        value={variant.weight_varian}
                        onChange={(e) => updateVariant(index, "weight_varian", e.target.value)}
                        placeholder="450"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-400"
                      />
                    </AdminField>
                    <AdminField
                      label="Harga coret varian"
                      hint="Harga sebelum diskon (tampil dicoret). 0 jika tidak ada promo."
                    >
                      <input
                        value={variant.compare_price_varian}
                        onChange={(e) => updateVariant(index, "compare_price_varian", e.target.value)}
                        placeholder="250.000"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-400"
                      />
                    </AdminField>
                    <AdminField label="Harga jual varian (tampil)" required hint="Harga utama yang dibayar untuk varian ini.">
                      <input
                        value={variant.price_varian}
                        onChange={(e) => updateVariant(index, "price_varian", e.target.value)}
                        placeholder="199.000"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-400"
                      />
                    </AdminField>
                    <AdminField
                      label="Inventaris varian (unit)"
                      hint={`Angka internal. Etalase: 0 = Habis; 1–${LOW_STOCK_MAX_UNITS} = Menipis; &gt;${LOW_STOCK_MAX_UNITS} = Tersedia.`}
                    >
                      <input
                        value={variant.stock}
                        onChange={(e) => updateVariant(index, "stock", e.target.value)}
                        placeholder="0"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-400"
                      />
                    </AdminField>
                  <div className="sm:col-span-2">
                    <AdminField
                      label="Gambar contoh varian (1 file, WebP)"
                      hint="Opsional — satu foto per varian; otomatis WebP."
                    >
                      <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 hover:bg-slate-50">
                        Unggah WebP
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => void handleVariantImage(index, e.target.files?.[0])}
                        />
                      </label>
                    </AdminField>
                    {variant.image && (
                      <img
                        src={variant.image}
                        alt={`Varian ${variant.name || index + 1}`}
                        className="mt-2 h-16 w-16 rounded-lg border border-slate-200 object-cover"
                      />
                    )}
                  </div>
                  </div>
                </div>
              ))}
              {form.variants.length === 0 && (
                <div className="rounded-xl border border-dashed border-slate-300 px-3 py-3 text-xs text-slate-500">
                  Belum ada varian. Klik &quot;Tambah Varian&quot; untuk menambahkan.
                </div>
              )}
            </div>
          </div>
          )}
        </div>

        <div className="space-y-6 xl:sticky xl:top-6 xl:max-h-[calc(100vh-3rem)] xl:self-start xl:overflow-y-auto">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-2 font-semibold text-slate-900">1. Validasi &amp; tayang</h2>
            <p className="mb-4 text-xs text-slate-500">
              Menentukan apakah produk tampil di toko, preorder, atau disembunyikan. Tambahkan field teks{" "}
              <code className="rounded bg-slate-100 px-1">listing_status</code>,{" "}
              <code className="rounded bg-slate-100 px-1">preorder_eta_id</code>,{" "}
              <code className="rounded bg-slate-100 px-1">preorder_eta_en</code>,{" "}
              <code className="rounded bg-slate-100 px-1">specs_json</code> di koleksi produk PocketBase bila belum ada.
            </p>
            <AdminField label="Status produk" required hint="Nonaktif = tidak tampil di katalog. Preorder = tampil dengan keterangan estimasi.">
              <div className="flex flex-col gap-2">
                {(
                  [
                    ["active", "Aktif", "Tampil normal di toko."],
                    ["inactive", "Tidak aktif", "Disembunyikan dari katalog (data tetap di admin)."],
                    ["preorder", "Preorder (PO)", "Tampil dengan label PO; wajib isi estimasi di bawah."],
                  ] as const
                ).map(([value, title, hint]) => (
                  <label
                    key={value}
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-2.5 text-sm ${
                      form.listing_status === value ? "border-slate-900 bg-slate-50" : "border-slate-200 hover:bg-slate-50/80"
                    }`}
                  >
                    <input
                      type="radio"
                      name="listing_status"
                      checked={form.listing_status === value}
                      onChange={() => setForm((prev) => ({ ...prev, listing_status: value as ListingStatus }))}
                      className="mt-0.5"
                    />
                    <span>
                      <span className="font-semibold text-slate-900">{title}</span>
                      <span className="mt-0.5 block text-xs font-normal text-slate-500">{hint}</span>
                    </span>
                  </label>
                ))}
              </div>
            </AdminField>
            {form.listing_status === "preorder" ? (
              <div className="mt-4 space-y-3 rounded-xl border border-amber-200 bg-amber-50/60 p-3">
                <AdminField label="Estimasi PO (Indonesia)" required hint="Contoh: 7–14 hari kerja setelah pelunasan.">
                  <input
                    value={form.preorder_eta_id}
                    onChange={(e) => setForm((prev) => ({ ...prev, preorder_eta_id: e.target.value }))}
                    placeholder="Mis. 10–20 hari kerja"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-400"
                  />
                </AdminField>
                <AdminField label="Preorder estimate (English)" hint="Opsional — untuk tampilan EN.">
                  <input
                    value={form.preorder_eta_en}
                    onChange={(e) => setForm((prev) => ({ ...prev, preorder_eta_en: e.target.value }))}
                    placeholder="e.g. 10–20 business days"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-400"
                  />
                </AdminField>
              </div>
            ) : null}
            <div className="mt-5">
              <AdminField label="Kondisi barang" hint="Default: baru.">
                <select
                  value={form.condition}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      condition: e.target.value as "new" | "used",
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                >
                  <option value="new">Baru</option>
                  <option value="used">Bekas</option>
                </select>
              </AdminField>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-3 font-semibold text-slate-900">2. Label produk</h2>
            <p className="mb-3 text-xs text-slate-500">Badge di kartu (Promo, New, Best Seller, Exclusive).</p>
            <div className="space-y-2 text-sm text-slate-700">
              {LABEL_OPTIONS.map((opt) => (
                <label key={opt.value} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.label.includes(opt.value)}
                    onChange={() => {
                      setForm((prev) => ({
                        ...prev,
                        label: prev.label.includes(opt.value)
                          ? prev.label.filter((x) => x !== opt.value)
                          : [...prev.label, opt.value],
                      }))
                    }}
                  />
                  {opt.label}
                </label>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-3 font-semibold text-slate-900">3. Kategori produk</h2>
            <AdminField label="Kategori" required hint="Filter di halaman produk &amp; URL kategori.">
              <select
                name="category"
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                value={form.category}
                onChange={handleChange}
              >
                <option value="">— Pilih kategori —</option>
                {categoryRows.map((c) => (
                  <option key={c.id} value={categoryProductKey(c)}>
                    {categoryLangLabel(c, "ID")}
                  </option>
                ))}
              </select>
            </AdminField>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-2 font-semibold text-slate-900">4. Informasi produk (spesifikasi fleksibel)</h2>
            <p className="mb-4 text-xs text-slate-500">
              Tambahkan baris bebas (ukuran, material, garansi, isi kotak, dll.). Tampil di halaman detail pembeli pada blok{" "}
              <b>Informasi produk</b> dengan bahasa sesuai pengaturan toko.
            </p>
            <div className="space-y-3">
              {form.specs.map((row, index) => (
                <div key={index} className="rounded-xl border border-slate-200 bg-slate-50/80 p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-600">Baris {index + 1}</span>
                    <button
                      type="button"
                      onClick={() => removeSpecRow(index)}
                      className="text-xs font-medium text-rose-600 hover:underline"
                    >
                      Hapus
                    </button>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      placeholder="Judul (ID) — mis. Material"
                      value={row.label_id}
                      onChange={(e) => updateSpecRow(index, "label_id", e.target.value)}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs outline-none focus:border-slate-400"
                    />
                    <input
                      placeholder="Title (EN)"
                      value={row.label_en}
                      onChange={(e) => updateSpecRow(index, "label_en", e.target.value)}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs outline-none focus:border-slate-400"
                    />
                    <input
                      placeholder="Nilai (ID)"
                      value={row.value_id}
                      onChange={(e) => updateSpecRow(index, "value_id", e.target.value)}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs outline-none focus:border-slate-400"
                    />
                    <input
                      placeholder="Value (EN)"
                      value={row.value_en}
                      onChange={(e) => updateSpecRow(index, "value_en", e.target.value)}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs outline-none focus:border-slate-400"
                    />
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={addSpecRow}
                className="w-full rounded-xl border border-dashed border-slate-300 py-2 text-xs font-semibold text-slate-600 hover:border-slate-400 hover:bg-slate-50"
              >
                + Tambah baris spesifikasi
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-3 font-semibold text-slate-900">Preview singkat</h2>
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
              <p className="line-clamp-2 text-sm font-semibold text-slate-900">
                {form.name_id || form.name_en || "Nama produk akan tampil di sini"}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {form.brand || "Brand"} • {form.category || "Kategori"}
              </p>
              <div className="mt-3">
                <p className="text-sm font-bold text-slate-900">
                  Rp {(
                    useVariants
                      ? Math.max(0, parseNumber((form.variants.find((v) => v.name.trim() && v.value.trim())?.price_varian) || "0"))
                      : (priceNum || 0)
                  ).toLocaleString("id-ID")}
                </p>
                {showStrikePreview && strikePreviewRp > 0 && (
                  <p className="text-xs text-slate-400 line-through">Rp {strikePreviewRp.toLocaleString("id-ID")}</p>
                )}
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Ketersediaan (preview toko):{" "}
                {availabilityLabel(
                  availabilityFromUnits(
                    useVariants ? form.variants.reduce((acc, v) => acc + Math.max(0, parseNumber(v.stock)), 0) : stockNum
                  ),
                  "ID"
                )}{" "}
                • Status: {previewListingLabel}
                {form.listing_status === "preorder" && form.preorder_eta_id.trim() ? (
                  <span className="block mt-1 text-amber-800">PO: {form.preorder_eta_id.trim()}</span>
                ) : null}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={loading}
            className="hidden w-full items-center justify-center gap-2 rounded-xl bg-slate-900 py-3 font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-70 xl:inline-flex"
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            {loading ? "Menyimpan..." : "Simpan Produk"}
          </button>
        </div>
      </div>

      <AdminStickySaveBar
        onSave={() => void handleSubmit()}
        saving={loading}
        label="Simpan Produk"
        savingLabel="Menyimpan..."
      />
    </div>
  )
}