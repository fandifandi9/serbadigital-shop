"use client"

import { useEffect, useMemo, useState, type ReactNode } from "react"
import AdminStickySaveBar from "@/components/admin/AdminStickySaveBar"
import { ProductGallerySlotEmptyHint } from "@/components/admin/ProductGallerySlotHint"
import type { CategoryRecord } from "@/lib/categories"
import { categoryLangLabel, categoryProductKey, fetchActiveCategoriesSorted } from "@/lib/categories"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { ArrowLeft, ImagePlus, Loader2, Save, Trash2 } from "lucide-react"
import { pbFile } from "@/lib/pbImage"
import { LOW_STOCK_MAX_UNITS, availabilityFromUnits, availabilityLabel } from "@/lib/productAvailability"
import {
  type ListingStatus,
  type ProductSpecRow,
  isActiveFromListingStatus,
  normalizeListingStatus,
  parseProductSpecs,
  stringifyProductSpecs,
} from "@/lib/productSpecs"
import { pb } from "@/lib/pocketbase"

type ProductForm = {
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
  condition: "new" | "used"
  listing_status: ListingStatus
  preorder_eta_id: string
  preorder_eta_en: string
  specs: ProductSpecRow[]
  label: string[]
  use_variants: boolean
  variants: {
    id?: string
    name: string
    value: string
    sku_varian: string
    compare_price_varian: string
    price_varian: string
    weight_varian: string
    stock: string
    image?: string
  }[]
}

const initialForm: ProductForm = {
  name_id: "",
  name_en: "",
  description_id: "",
  description_en: "",
  video_url: "",
  price: "0",
  compare_price: "0",
  stock: "0",
  sku: "",
  category: "",
  brand: "",
  weight: "0",
  condition: "new",
  listing_status: "active",
  preorder_eta_id: "",
  preorder_eta_en: "",
  specs: [],
  label: [],
  use_variants: false,
  variants: [],
}

type ProductVariantRecord = {
  id: string
  product_id?: string
  name?: string
  value?: string
  sku_varian?: string
  price_varian?: number
  compare_price_varian?: number
  weight_varian?: number
  stock?: number
  image?: string
  is_active?: boolean
  sort_order?: number
}

const LABEL_OPTIONS = [
  { value: "best_seller", label: "Best Seller" },
  { value: "new", label: "New" },
  { value: "promo", label: "Promo" },
  { value: "exclusive", label: "Exclusive" },
]

function normalizeProductLabelField(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.filter((x): x is string => typeof x === "string")
  if (typeof raw === "string" && raw.trim()) return [raw.trim()]
  return []
}

const IMAGE_SLOT_COUNT = 5
const MAX_RAW_IMAGE_BYTES = 12 * 1024 * 1024

type EditImageSlot = { kind: "existing"; name: string } | { kind: "new"; file: File } | null

function emptyImageSlots(): EditImageSlot[] {
  return Array.from({ length: IMAGE_SLOT_COUNT }, () => null)
}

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

export default function EditProductPage() {
  const MAX_IMAGE_MP = 2
  const MAX_IMAGE_SIDE = 1800
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const [form, setForm] = useState<ProductForm>(initialForm)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [existingVariantIds, setExistingVariantIds] = useState<string[]>([])
  const [imageSlots, setImageSlots] = useState<EditImageSlot[]>(() => emptyImageSlots())
  const [initialImageNames, setInitialImageNames] = useState<string[]>([])
  const [saveError, setSaveError] = useState("")
  const [categoryRows, setCategoryRows] = useState<CategoryRecord[]>([])
  const [compareFieldReady, setCompareFieldReady] = useState<boolean | null>(null)
  const [variantFieldSetupLoading, setVariantFieldSetupLoading] = useState(false)

  const formatNumber = (value: string | number) => {
    const raw = String(value ?? "").replaceAll(".", "").replace(/\D/g, "")
    if (!raw) return ""
    return Number(raw).toLocaleString("id-ID")
  }

  const parseNumber = (value: string) => Number((value || "").replaceAll(".", "")) || 0

  const useVariants = form.use_variants
  const stockNum = Math.max(0, parseNumber(form.stock))
  const priceNum = parseNumber(form.price)
  const compareNum = parseNumber(form.compare_price)
  const previewListingLabel = useMemo(() => {
    if (form.listing_status === "inactive") return "Nonaktif"
    if (form.listing_status === "preorder") return "Preorder"
    return "Aktif"
  }, [form.listing_status])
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
  const showStrikePreview = !useVariants
    ? compareNum > priceNum && priceNum > 0
    : hasVariantDiscountPreview
  const strikePreviewRp = !useVariants ? compareNum : previewVariantRow ? parseNumber(previewVariantRow.compare_price_varian) : 0
  const hasDiscount = compareNum > priceNum && priceNum > 0
  const discountPct = hasDiscount ? Math.round(((compareNum - priceNum) / compareNum) * 100) : 0

  useEffect(() => {
    void fetchActiveCategoriesSorted().then(setCategoryRows).catch(() => setCategoryRows([]))
  }, [])

  useEffect(() => {
    void fetch("/api/setup/product-variants", { cache: "no-store" })
      .then((r) => r.json())
      .then((data: { ready?: boolean }) => setCompareFieldReady(Boolean(data.ready)))
      .catch(() => setCompareFieldReady(false))
  }, [])

  const runCompareFieldSetup = async () => {
    setVariantFieldSetupLoading(true)
    try {
      const token = pb.authStore.token
      if (!token) {
        alert("Sesi admin habis. Login ulang.")
        return
      }
      const res = await fetch("/api/admin/product-variants/setup", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = (await res.json()) as { ok?: boolean; message?: string; error?: string }
      if (data.ok) {
        setCompareFieldReady(true)
        alert(
          data.message?.includes("added")
            ? "Field compare_price_varian berhasil dibuat. Isi harga coret varian lalu simpan lagi."
            : "Field compare_price_varian sudah ada. Isi harga coret lalu simpan.",
        )
      } else {
        alert(data.error || data.message || "Gagal membuat field PocketBase.")
      }
    } catch {
      alert("Gagal menghubungi server setup.")
    } finally {
      setVariantFieldSetupLoading(false)
    }
  }

  useEffect(() => {
    const loadProduct = async () => {
      if (!params?.id) return
      try {
        const product = await pb.collection("products").getOne(params.id)
        const pr = product as Record<string, unknown>
        let listingStatus: ListingStatus = "active"
        if (pr.listing_status != null && String(pr.listing_status).trim()) {
          listingStatus = normalizeListingStatus(pr.listing_status)
        } else if (product.is_active === false) {
          listingStatus = "inactive"
        }
        let variantRes: ProductVariantRecord[] = []
        try {
          variantRes = await pb.collection("product_variants").getFullList<ProductVariantRecord>({
            filter: `product_id = "${params.id}"`,
            sort: "sort_order,created",
          })
        } catch (variantErr) {
          console.warn("LOAD PRODUCT VARIANTS ERROR:", variantErr)
          variantRes = []
        }
        setForm({
          name_id: product.name_id || "",
          name_en: product.name_en || "",
          description_id: product.description_id || "",
          description_en: product.description_en || "",
          video_url: String((product as Record<string, unknown>).video_url ?? "").trim(),
          price: formatNumber(String(product.price || 0)),
          compare_price: formatNumber(String(product.compare_price || 0)),
          stock: formatNumber(String(product.stock || 0)),
          sku: product.sku || "",
          category: product.category || "",
          brand: product.brand || "",
          weight: formatNumber(String(product.weight || 0)),
          condition: product.condition === "used" ? "used" : "new",
          listing_status: listingStatus,
          preorder_eta_id: String(pr.preorder_eta_id ?? "").trim(),
          preorder_eta_en: String(pr.preorder_eta_en ?? "").trim(),
          specs: parseProductSpecs(pr.specs_json),
          label: normalizeProductLabelField(product.label),
          use_variants: (variantRes || []).length > 0,
          variants: (variantRes || []).map((v) => ({
            id: v.id,
            name: v.name || "",
            value: v.value || "",
            sku_varian: v.sku_varian || "",
            compare_price_varian: formatNumber(String(v.compare_price_varian || 0)),
            price_varian: formatNumber(String(v.price_varian || 0)),
            weight_varian: formatNumber(String(v.weight_varian || 0)),
            stock: formatNumber(String(v.stock || 0)),
            image: v.image ? pb.files.getURL(v as unknown as Record<string, unknown>, v.image) : "",
          })),
        })
        setExistingVariantIds((variantRes || []).map((v) => v.id))
        const imgNames = Array.isArray(product.image) ? (product.image as string[]).map(String) : []
        setInitialImageNames(imgNames)
        setImageSlots(
          Array.from({ length: IMAGE_SLOT_COUNT }, (_, i) =>
            imgNames[i] ? { kind: "existing" as const, name: imgNames[i] } : null
          )
        )
      } catch (err) {
        console.error("LOAD PRODUCT FOR EDIT ERROR:", err)
        alert("Produk tidak ditemukan")
        router.push("/admin/products")
      } finally {
        setLoading(false)
      }
    }

    void loadProduct()
  }, [params?.id, router])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target
    const numericFields = ["price", "compare_price", "stock", "weight"]
    const nextValue = numericFields.includes(name) ? formatNumber(value) : value
    setForm((prev) => ({ ...prev, [name]: nextValue }))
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
        variants: prev.variants.map((variant, i) => (i === index ? { ...variant, image: dataUrl } : variant)),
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
        next[slotIndex] = { kind: "new", file: webp }
        return next
      })
    } catch {
      alert("Gagal memproses gambar. Pastikan file gambar valid.")
    }
  }

  const handleSubmit = async () => {
    if (!params?.id) return
    setSaveError("")
    const validVariants = useVariants ? form.variants.filter((v) => v.name.trim() && v.value.trim()) : []
    const galleryCount = imageSlots.filter(Boolean).length
    if (galleryCount === 0) {
      setSaveError("Minimal isi 1 gambar pada slot foto (1–5).")
      return
    }
    if (!form.category.trim()) {
      setSaveError("Kategori wajib diisi (panel kanan).")
      return
    }
    if (form.listing_status === "preorder" && !form.preorder_eta_id.trim()) {
      setSaveError("Preorder: isi estimasi waktu (Bahasa Indonesia) wajib diisi.")
      return
    }
    if (useVariants) {
      if (validVariants.length === 0) {
        setSaveError("Minimal isi 1 varian dengan nama dan nilai.")
        return
      }
      if (validVariants.some((variant) => parseNumber(variant.price_varian) <= 0)) {
        setSaveError("Harga varian wajib lebih dari 0.")
        return
      }
    } else if (parseNumber(form.price) <= 0) {
      setSaveError("Harga produk wajib lebih dari 0.")
      return
    }
    if (!useVariants && compareNum > 0 && compareNum < priceNum) {
      setSaveError("Harga coret harus lebih besar dari harga utama.")
      return
    }
    if (useVariants) {
      for (const v of validVariants) {
        const cp = parseNumber(v.compare_price_varian)
        const sp = parseNumber(v.price_varian)
        if (cp > 0 && cp <= sp) {
          setSaveError("Harga coret varian harus lebih besar dari harga jual (per varian).")
          return
        }
      }
    }
    try {
      setSaving(true)
      await pb.collection("products").update(params.id, {
        // For products with variants, keep central price/stock/weight synced from variants
        name_id: form.name_id,
        name_en: form.name_en,
        description_id: form.description_id,
        description_en: form.description_en,
        video_url: form.video_url.trim(),
        price: (() => {
          if (!useVariants) return parseNumber(form.price)
          const first = form.variants.find((v) => v.name.trim() && v.value.trim())
          return Math.max(0, parseNumber(first?.price_varian || "0"))
        })(),
        compare_price: useVariants
          ? Math.max(0, ...validVariants.map((v) => parseNumber(v.compare_price_varian)))
          : parseNumber(form.compare_price),
        stock: (() => {
          if (!useVariants) return parseNumber(form.stock)
          return form.variants.reduce((acc, variant) => acc + Math.max(0, parseNumber(variant.stock)), 0)
        })(),
        sku: (() => {
          if (!useVariants) return form.sku
          const first = form.variants.find((v) => v.name.trim() && v.value.trim())
          return first?.sku_varian?.trim() || form.sku
        })(),
        category: form.category,
        brand: form.brand,
        weight: (() => {
          if (!useVariants) return parseNumber(form.weight)
          const first = form.variants.find((v) => v.name.trim() && v.value.trim())
          return Math.max(0, parseNumber(first?.weight_varian || "0"))
        })(),
        condition: form.condition,
        listing_status: form.listing_status,
        preorder_eta_id: form.preorder_eta_id.trim(),
        preorder_eta_en: form.preorder_eta_en.trim(),
        specs_json: stringifyProductSpecs(form.specs),
        is_active: isActiveFromListingStatus(form.listing_status),
        label: form.label,
      })

      const keptExistingNames = imageSlots
        .map((s) => (s?.kind === "existing" ? s.name : null))
        .filter((x): x is string => Boolean(x))
      const removedFromSlots = initialImageNames.filter((n) => !keptExistingNames.includes(n))
      if (removedFromSlots.length > 0) {
        await pb.collection("products").update(params.id, { "image-": removedFromSlots } as Record<string, unknown>)
      }
      const newSlotFiles = imageSlots.flatMap((s) => (s?.kind === "new" ? [s.file] : []))
      if (newSlotFiles.length > 0) {
        const imageForm = new FormData()
        newSlotFiles.forEach((file) => imageForm.append("image+", file))
        await pb.collection("products").update(params.id, imageForm)
      }

      const currentIds = validVariants.map((v) => v.id).filter(Boolean) as string[]
      const deletedIds = existingVariantIds.filter((id) => !currentIds.includes(id))

      const dataUrlToFile = (dataUrl: string, filename: string) => {
        const [meta, content] = dataUrl.split(",")
        const mime = meta.match(/data:(.*?);base64/)?.[1] || "image/webp"
        const binary = atob(content || "")
        const arr = new Uint8Array(binary.length)
        for (let i = 0; i < binary.length; i++) arr[i] = binary.charCodeAt(i)
        return new File([arr], filename, { type: mime })
      }

      for (const deleteId of deletedIds) {
        await pb.collection("product_variants").delete(deleteId)
      }

      let compareNotPersisted = false

      for (let i = 0; i < validVariants.length; i++) {
        const variant = validVariants[i]
        const expectedCompare = Math.max(0, parseNumber(variant.compare_price_varian))
        const payload = new FormData()
        payload.append("product_id", params.id)
        payload.append("name", variant.name.trim())
        payload.append("value", variant.value.trim())
        payload.append("sku_varian", variant.sku_varian.trim())
        payload.append("price_varian", String(parseNumber(variant.price_varian)))
        payload.append("compare_price_varian", String(expectedCompare))
        payload.append("weight_varian", String(parseNumber(variant.weight_varian)))
        payload.append("stock", String(Math.max(0, parseNumber(variant.stock))))
        payload.append("sort_order", String(i + 1))
        payload.append("is_active", "true")
        if (variant.image?.startsWith("data:image/")) {
          payload.append("image", dataUrlToFile(variant.image, `variant-${i + 1}.webp`))
        }
        let recordId = variant.id
        if (variant.id) {
          await pb.collection("product_variants").update(variant.id, payload)
        } else {
          const created = await pb.collection("product_variants").create<{ id: string }>(payload)
          recordId = created.id
        }
        if (expectedCompare > 0 && recordId) {
          const saved = await pb.collection("product_variants").getOne<{ compare_price_varian?: number }>(recordId)
          const got = Math.max(0, Number(saved.compare_price_varian) || 0)
          if (got !== expectedCompare) compareNotPersisted = true
        }
      }

      if (compareNotPersisted) {
        setCompareFieldReady(false)
        setSaveError(
          "Harga coret varian tidak tersimpan di PocketBase. Klik «Buat field harga coret» di bagian varian, lalu simpan lagi.",
        )
        alert(
          "Produk tersimpan, tetapi harga coret varian tidak masuk database.\n\nKlik tombol «Buat field harga coret» lalu isi ulang harga coret dan simpan.",
        )
        return
      }

      alert("Produk berhasil diperbarui")
      router.push("/admin/products")
    } catch (err) {
      console.error("UPDATE PRODUCT ERROR:", err)
      setSaveError("Gagal menyimpan perubahan produk. Periksa field PocketBase atau konsol.")
      alert("Gagal menyimpan perubahan produk")
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500 shadow-sm">
        Memuat data produk...
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500">Produk</p>
            <h1 className="mt-1 text-2xl font-semibold text-slate-900">Edit Produk</h1>
            <p className="mt-1 text-sm text-slate-500">Perbarui detail produk dan simpan perubahan secara langsung.</p>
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

      {saveError ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{saveError}</div>
      ) : null}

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
                {imageSlots.map((cell, idx) => (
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
                      {cell?.kind === "existing" ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={pbFile("products", String(params?.id ?? ""), cell.name)}
                          alt={cell.name}
                          className="absolute inset-0 h-full w-full object-cover"
                        />
                      ) : cell?.kind === "new" ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={URL.createObjectURL(cell.file)}
                          alt={cell.file.name}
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
                    {cell ? (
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
                  value={form.name_id}
                  onChange={handleChange}
                  placeholder="Contoh: Sepatu running pria"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                />
              </AdminField>
              <AdminField label="Judul (English)" hint="Opsional — untuk tampilan EN.">
                <input
                  name="name_en"
                  value={form.name_en}
                  onChange={handleChange}
                  placeholder="Men’s running shoes"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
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
                  value={form.description_id}
                  onChange={handleChange}
                  rows={4}
                  placeholder="Jelaskan produk untuk pembeli bahasa Indonesia."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                />
              </AdminField>
              <AdminField label="Description (English)" hint="Opsional.">
                <textarea
                  name="description_en"
                  value={form.description_en}
                  onChange={handleChange}
                  rows={4}
                  placeholder="Materials, sizing, warranty, etc."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                />
              </AdminField>
              <AdminField label="Video YouTube" hint="Link video YouTube produk (opsional). Contoh: https://www.youtube.com/watch?v=xxxxx atau https://youtu.be/xxxxx">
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
                value={form.brand}
                onChange={handleChange}
                placeholder="Contoh: Serbadigital"
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
              />
            </AdminField>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-3 text-sm font-semibold text-slate-900">4. Varian produk</h2>
            <p className="mb-4 text-xs text-slate-500">
              Default: <b>tanpa varian</b> — SKU, berat, harga, dan inventaris sentral. Pilih <b>Ya</b> untuk opsi per varian (foto contoh per varian, WebP).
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
              Inventaris angka internal; pembeli melihat <b>Habis</b> / <b>Menipis</b> (1–{LOW_STOCK_MAX_UNITS}) / <b>Tersedia</b> (&gt;
              {LOW_STOCK_MAX_UNITS}).
            </p>
            {useVariants && compareFieldReady === false ? (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5">
                <p className="text-xs text-amber-900">
                  Field <b>compare_price_varian</b> belum ada di PocketBase — harga coret selalu kembali ke 0 setelah simpan.
                </p>
                <button
                  type="button"
                  onClick={() => void runCompareFieldSetup()}
                  disabled={variantFieldSetupLoading}
                  className="shrink-0 rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800 disabled:opacity-60"
                >
                  {variantFieldSetupLoading ? "Memproses..." : "Buat field harga coret"}
                </button>
              </div>
            ) : null}
            {useVariants && compareFieldReady === true ? (
              <p className="mt-2 text-[11px] font-medium text-emerald-700">Field harga coret varian siap di PocketBase.</p>
            ) : null}
          </div>

          {!useVariants && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-4 text-sm font-semibold text-slate-900">Harga &amp; inventaris (sentral)</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <AdminField label="SKU" hint="Opsional. Kode internal / etalase.">
                  <input
                    name="sku"
                    value={form.sku}
                    onChange={handleChange}
                    placeholder="SB-PRD-001"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                  />
                </AdminField>
                <AdminField label="Berat (gram)" hint="Untuk perhitungan ongkir.">
                  <input
                    name="weight"
                    value={form.weight}
                    onChange={handleChange}
                    placeholder="500"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                  />
                </AdminField>
                <AdminField label="Harga coret" hint="Harga sebelum diskon; 0 jika tidak ada promo.">
                  <input
                    name="compare_price"
                    value={form.compare_price}
                    onChange={handleChange}
                    placeholder="200.000"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                  />
                </AdminField>
                <AdminField label="Harga jual (tampil)" required hint="Harga utama yang dibayar pembeli.">
                  <input
                    name="price"
                    value={form.price}
                    onChange={handleChange}
                    placeholder="150.000"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                  />
                </AdminField>
                <AdminField
                  label="Inventaris (unit internal)"
                  hint={`Checkout & stok. Tampilan: 0 = Habis; 1–${LOW_STOCK_MAX_UNITS} = Menipis; &gt;${LOW_STOCK_MAX_UNITS} = Tersedia.`}
                  required
                >
                  <input
                    name="stock"
                    value={form.stock}
                    onChange={handleChange}
                    placeholder="25"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400"
                  />
                </AdminField>
              </div>
              {hasDiscount ? <p className="mt-3 text-sm font-medium text-emerald-600">Diskon tampil: {discountPct}%</p> : null}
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
              <p className="mb-3 text-xs text-slate-500">Fleksibel: bisa warna, tipe, ukuran, atau atribut lain.</p>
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
                        {variant.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={variant.image}
                            alt={`Varian ${variant.name || index + 1}`}
                            className="mt-2 h-16 w-16 rounded-lg border border-slate-200 object-cover"
                          />
                        ) : null}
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
              <p className="mt-3 text-xs text-amber-700">
                Harga, inventaris, dan berat produk pusat otomatis mengikuti varian default.
              </p>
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
                {form.category && !categoryRows.some((c) => categoryProductKey(c) === form.category) && (
                  <option value={form.category}>Lama: {form.category}</option>
                )}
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
                  Rp{" "}
                  {(
                    useVariants
                      ? Math.max(
                          0,
                          parseNumber(form.variants.find((v) => v.name.trim() && v.value.trim())?.price_varian || "0")
                        )
                      : priceNum || 0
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
                  <span className="mt-1 block text-amber-800">PO: {form.preorder_eta_id.trim()}</span>
                ) : null}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={saving}
            className="hidden w-full items-center justify-center gap-2 rounded-xl bg-slate-900 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-70 xl:inline-flex"
          >
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            {saving ? "Menyimpan..." : "Simpan Perubahan"}
          </button>
        </div>
      </div>

      <AdminStickySaveBar
        onSave={() => void handleSubmit()}
        saving={saving}
        label="Simpan Perubahan"
        savingLabel="Menyimpan..."
      />
    </div>
  )
}
