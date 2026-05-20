"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useParams, useRouter, useSearchParams } from "next/navigation"
import { pb } from "@/lib/pocketbase"
import { pbFile } from "@/lib/pbImage"
import { openChatWidget, writeChatProductContext } from "@/lib/chatProductContext"
import type { CategoryRecord } from "@/lib/categories"
import { categoryLangLabel, categoryProductKey, fetchActiveCategoriesSorted } from "@/lib/categories"
import {
  availabilityFromUnits,
  availabilityLabel,
  availabilityToneClass,
  buyerAvailabilityFromListing,
} from "@/lib/productAvailability"
import { normalizeListingStatus, parseProductSpecs, specRowLabel, specRowValue } from "@/lib/productSpecs"
import { useApp } from "@/context/AppContext"
import { useCart } from "@/context/CartContext"
import { useWishlist } from "@/context/WishlistContext"
import Link from "next/link"
import ProductVoucherPanel from "@/components/vouchers/ProductVoucherPanel"
import { captureAffiliateRefFromUrl } from "@/lib/affiliateReferral"
import { redirectToSignIn } from "@/lib/authNavigation"
import AffiliateGuestCheckoutBar from "@/components/affiliate/AffiliateGuestCheckoutBar"
import BrandMark from "@/components/brand/BrandMark"
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Heart,
  Link2,
  MessageCircle,
  Minus,
  Plus,
  ShoppingCart,
  Star,
  Truck,
  ShieldCheck,
  RotateCcw,
  Zap,
} from "lucide-react"

type ProductRecord = {
  id: string
  created?: string
  sku?: string
  name_id?: string
  name_en?: string
  description_id?: string
  description_en?: string
  price?: number
  compare_price?: number
  image?: string[]
  weight?: number
  category?: string
  brand?: string
  stock?: number
  rating?: number
  rating_avg?: number
  rating_count?: number
  label?: string[] | string
  condition?: "new" | "used" | string
  listing_status?: string
  preorder_eta_id?: string
  preorder_eta_en?: string
  specs_json?: string
}

type RelatedProduct = {
  id: string
  has_variants?: boolean
  created?: string
  sku?: string
  name_id?: string
  name_en?: string
  price?: number
  compare_price?: number
  image?: string[]
  weight?: number
  category?: string
  brand?: string
  rating?: number
  label?: string[] | string
  condition?: "new" | "used" | string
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
  image?: string
  is_active?: boolean
  stock?: number
  sort_order?: number
}

type ReviewRecord = {
  id: string
  user_id?: string
  user_name?: string
  user_avatar?: string
  rating?: number
  comment?: string
  is_visible?: boolean
  created: string
}

const formatCurrency = (value?: number) => `Rp ${(value || 0).toLocaleString("id-ID")}`

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))

const safeArray = (v: unknown): string[] => (Array.isArray(v) ? (v.filter((x) => typeof x === "string") as string[]) : [])

const normalizeLabels = (v: ProductRecord["label"]): string[] => {
  if (Array.isArray(v)) return safeArray(v)
  if (typeof v === "string" && v.trim()) return [v]
  return []
}

const getBadgeText = (labels: string[], hasDiscount: boolean) => {
  // Preference: Promo > New > Best Seller > Exclusive
  if (hasDiscount || labels.includes("promo")) return "Promo"
  if (labels.includes("new")) return "New"
  if (labels.includes("best_seller")) return "Best Seller"
  if (labels.includes("exclusive")) return "Exclusive"
  return ""
}

const renderStars = (value: number) => {
  const rounded = clamp(value, 0, 5)
  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: 5 }).map((_, idx) => {
        const active = idx + 1 <= Math.round(rounded)
        return (
          <Star
            key={idx}
            className={active ? "h-4 w-4 fill-amber-400 text-amber-400" : "h-4 w-4 text-gray-300"}
          />
        )
      })}
    </div>
  )
}

export default function ProductDetailPage() {
  const { id } = useParams()
  const router = useRouter()
  const searchParams = useSearchParams()
  const { lang, storefrontUser: user } = useApp()

  useEffect(() => {
    captureAffiliateRefFromUrl(searchParams.toString())
  }, [searchParams])
  const { addToCart } = useCart()
  const { isWished, toggle } = useWishlist()

  const [product, setProduct] = useState<ProductRecord | null>(null)
  const [loading, setLoading] = useState(true)
  const [adding, setAdding] = useState(false)
  const [qty, setQty] = useState(1)
  const [activeImage, setActiveImage] = useState(0)
  const [related, setRelated] = useState<RelatedProduct[]>([])
  const [loadingRelated, setLoadingRelated] = useState(false)
  const [variantOptions, setVariantOptions] = useState<ProductVariantRecord[]>([])
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null)
  const [categoryByProductKey, setCategoryByProductKey] = useState<Record<string, CategoryRecord>>({})
  const [reviews, setReviews] = useState<ReviewRecord[]>([])
  const [reviewPage, setReviewPage] = useState(1)
  const [reviewTotalPages, setReviewTotalPages] = useState(1)
  const [zoomOpen, setZoomOpen] = useState(false)
  const galleryTouchStartX = useRef<number | null>(null)
  const gallerySwipeLockUntil = useRef(0)
  const [detailTab, setDetailTab] = useState<"description" | "productInfo">("description")
  const [descExpanded, setDescExpanded] = useState(false)

  useEffect(() => {
    void fetchActiveCategoriesSorted().then((list) => {
      const r: Record<string, CategoryRecord> = {}
      for (const c of list) r[categoryProductKey(c)] = c
      setCategoryByProductKey(r)
    })
  }, [])

  // Keep hooks order stable (cannot call hooks after early returns)
  const images = useMemo(() => product?.image || [], [product?.image])

  useEffect(() => {
    const load = async () => {
      try {
        const res = await pb.collection("products").getOne<ProductRecord>(id as string)
        const variantRes = await pb.collection("product_variants").getFullList<ProductVariantRecord>({
          filter: `product_id = "${id}" && is_active = true`,
          sort: "sort_order,created",
        })
        setProduct(res)
        setVariantOptions(variantRes || [])
        // Wajib pilih varian secara eksplisit — jangan auto-pilih varian pertama
        setSelectedVariantId(null)
        setActiveImage(0)
        setQty(1)
      } catch (err) {
        console.error("ERROR LOAD PRODUCT:", err)
      } finally {
        setLoading(false)
      }
    }

    if (id) void load()
  }, [id])

  useEffect(() => {
    const loadRelated = async () => {
      if (!product?.id) return
      if (!product.category) {
        setRelated([])
        return
      }

      setLoadingRelated(true)
      try {
        // Escape quotes for PB filter
        const cat = product.category.replaceAll('"', "\\\"")
        const res = await pb.collection("products").getList<RelatedProduct>(1, 4, {
          filter: `is_active = true && id != "${product.id}" && category = "${cat}"`,
          sort: "-created",
        })
        const items = res.items || []
        const flagged = await Promise.all(
          items.map(async (p) => {
            try {
              const v = await pb.collection("product_variants").getList(1, 1, {
                filter: `product_id = "${p.id}" && is_active = true`,
              })
              return { ...p, has_variants: (Number(v.totalItems) || 0) > 0 }
            } catch {
              return { ...p, has_variants: false }
            }
          })
        )
        setRelated(flagged)
      } catch (err) {
        console.error("ERROR LOAD RELATED PRODUCTS:", err)
        setRelated([])
      } finally {
        setLoadingRelated(false)
      }
    }

    void loadRelated()
  }, [product?.category, product?.id])

  useEffect(() => {
    if (!product?.id) return
    if (typeof window === "undefined") return
    const productName =
      (lang === "EN" ? product.name_en || product.name_id : product.name_id) ||
      product.name_id ||
      product.name_en ||
      "Produk"
    const priceBase = Number(product.price) || 0
    const selectedVariant = variantOptions.find((v) => v.id === selectedVariantId) || null
    const selectedVariantImageUrl =
      selectedVariant?.image && product.id
        ? pb.files.getURL(selectedVariant as unknown as Record<string, unknown>, selectedVariant.image)
        : ""
    const mainImg = images[activeImage] || images[0]
    const fallbackImageUrl = mainImg ? pbFile("products", product.id, mainImg) : ""
    const productImageUrl = selectedVariantImageUrl || fallbackImageUrl || ""
    const variantPricesGuess = variantOptions
      .map((v) => Math.max(0, Number(v.price_varian) || 0))
      .filter((n) => n > 0)
    const variantMinGuess = variantPricesGuess.length ? Math.min(...variantPricesGuess) : priceBase
    const effectivePriceChat =
      variantOptions.length > 0 ? (selectedVariant ? Number(selectedVariant.price_varian ?? 0) : variantMinGuess) : priceBase
    writeChatProductContext({
      product_id: product.id,
      product_name: productName,
      product_link: window.location.pathname,
      product_image_url: productImageUrl,
      product_price: effectivePriceChat,
    })
  }, [
    product?.id,
    product?.name_id,
    product?.name_en,
    product?.price,
    lang,
    variantOptions,
    selectedVariantId,
    images,
    activeImage,
  ])

  useEffect(() => {
    const loadReviews = async () => {
      if (!id) return
      try {
        const variantIds = variantOptions.map((item) => item.id).filter(Boolean)
        const variantFilter =
          variantIds.length > 0
            ? ` || (${variantIds.map((variantId) => `variant_id = "${variantId}"`).join(" || ")})`
            : ""
        const res = await pb.collection("reviews").getList<ReviewRecord>(reviewPage, 10, {
          filter: `(product_id = "${id}"${variantFilter}) && is_visible = true`,
          sort: "-created",
        })
        setReviews(res.items || [])
        setReviewTotalPages(Math.max(1, Number(res.totalPages) || 1))
      } catch (err) {
        console.error("ERROR LOAD REVIEWS:", err)
        setReviews([])
        setReviewTotalPages(1)
      }
    }
    void loadReviews()
  }, [id, reviewPage, variantOptions])

  useEffect(() => {
    if (!product) return
    const selectedVariant = variantOptions.find((v) => v.id === selectedVariantId) || null
    const selectedVariantStock = Math.max(0, Number(selectedVariant?.stock) || 0)
    const effectiveStock =
      variantOptions.length > 0
        ? selectedVariant
          ? selectedVariantStock
          : 0
        : Math.max(0, Number(product.stock) || 0)

    if (effectiveStock <= 0) {
      setQty(1)
      return
    }
    setQty((prev) => Math.min(prev, effectiveStock))
  }, [product, selectedVariantId, variantOptions])

  useEffect(() => {
    setDetailTab("description")
    setDescExpanded(false)
  }, [id])

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="animate-pulse text-gray-400">
          {lang === "EN" ? "Loading product..." : "Memuat produk..."}
        </p>
      </div>
    )
  }

  if (!product) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-gray-400">
          {lang === "EN" ? "Product not found" : "Produk tidak ditemukan"}
        </p>
      </div>
    )
  }

  const name = lang === "EN" ? product.name_en || product.name_id : product.name_id
  const desc = lang === "EN" ? product.description_en || product.description_id : product.description_id

  const price = Number(product.price) || 0
  const compare = Number(product.compare_price) || 0

  const mainImage = images[activeImage] || images[0]
  const labels = normalizeLabels(product.label)
  const variants = variantOptions
  const selectedVariant = variants.find((v) => v.id === selectedVariantId) || null
  const selectedVariantImageUrl = selectedVariant?.image
    ? pb.files.getURL(selectedVariant as unknown as Record<string, unknown>, selectedVariant.image)
    : ""
  const imageUrl = selectedVariantImageUrl || (mainImage ? pbFile("products", product.id, mainImage) : "/placeholder.png")
  const stock = Math.max(0, Number(product.stock) || 0)
  const selectedVariantStock = Math.max(0, Number(selectedVariant?.stock) || 0)
  const effectiveStock = variants.length > 0 ? (selectedVariant ? selectedVariantStock : 0) : stock
  const variantUnitPrices = variants.map((v) => Math.max(0, Number(v.price_varian) || 0)).filter((n) => n > 0)
  const variantPriceMin = variantUnitPrices.length ? Math.min(...variantUnitPrices) : 0
  const variantPriceMax = variantUnitPrices.length ? Math.max(...variantUnitPrices) : 0
  const needsVariantChoice = variants.length > 0 && !selectedVariant
  const listingSt = normalizeListingStatus(product.listing_status)
  const preorderEta =
    lang === "EN"
      ? (product.preorder_eta_en || product.preorder_eta_id || "").trim()
      : (product.preorder_eta_id || product.preorder_eta_en || "").trim()
  const availabilityNow = needsVariantChoice
    ? null
    : buyerAvailabilityFromListing({
        listingPreorder: listingSt === "preorder",
        units: effectiveStock,
      })
  const effectivePrice =
    variants.length > 0 ? Number(selectedVariant?.price_varian ?? 0) : price
  const effectiveWeight =
    variants.length > 0
      ? Number(selectedVariant?.weight_varian ?? Number(product.weight || 0))
      : Number(product.weight || 0)
  const effectiveSku = selectedVariant?.sku_varian || product.sku
  const effectiveCompare = (() => {
    if (!selectedVariant) return compare
    const r = selectedVariant.compare_price_varian
    if (r !== undefined && r !== null && String(r).trim() !== "" && !Number.isNaN(Number(r))) {
      return Math.max(0, Number(r))
    }
    return compare
  })()
  const hasDiscount = !needsVariantChoice && effectiveCompare > effectivePrice && effectivePrice > 0
  const discountPct = hasDiscount
    ? clamp(Math.round(((effectiveCompare - effectivePrice) / effectiveCompare) * 100), 1, 99)
    : 0
  const saved = hasDiscount ? effectiveCompare - effectivePrice : 0
  const badge = getBadgeText(labels, hasDiscount)
  const rating = clamp(Number(product.rating_avg ?? product.rating) || 0, 0, 5)
  const ratingCount = Math.max(0, Number(product.rating_count) || 0)
  const liveRatingCount = reviews.length
  const liveRatingAvg =
    liveRatingCount > 0
      ? reviews.reduce((acc, item) => acc + (Number(item.rating) || 0), 0) / liveRatingCount
      : 0
  const effectiveRating = liveRatingCount > 0 ? clamp(liveRatingAvg, 0, 5) : rating
  const effectiveRatingCount = liveRatingCount > 0 ? liveRatingCount : ratingCount
  const reviewCount = effectiveRatingCount

  const flexibleSpecs = parseProductSpecs(product.specs_json)

  const handleAddToCart = () => {
    captureAffiliateRefFromUrl(searchParams.toString())
    if (!user) {
      const returnPath =
        typeof window !== "undefined"
          ? `${window.location.pathname}${window.location.search}`
          : `/products/${id}`
      redirectToSignIn(router, returnPath)
      return false
    }
    if (variants.length > 0 && !selectedVariant) {
      alert(lang === "EN" ? "Please select a variant first." : "Pilih varian terlebih dahulu.")
      return false
    }
    if (effectiveStock <= 0) return false
    if (effectivePrice <= 0) {
      alert("Harga varian belum valid. Cek harga varian di admin produk.")
      return false
    }
    setAdding(true)
    const cartId = selectedVariant ? `${product.id}::${selectedVariant.id}` : product.id

    addToCart({
      id: cartId,
      name: product.name_id || product.name_en || "Produk",
      brand: product.brand,
      sku: effectiveSku,
      price: effectivePrice,
      compare_price: variants.length > 0 && selectedVariant
        ? Math.max(0, Number(selectedVariant.compare_price_varian) || 0) || Number(product.compare_price) || 0
        : Number(product.compare_price) || 0,
      image: selectedVariant?.image || product.image?.[0],
      image_collection: selectedVariant?.image ? "product_variants" : "products",
      image_record_id: selectedVariant?.image ? selectedVariant.id : product.id,
      weight: effectiveWeight,
      quantity: qty,
      product_id: product.id,
      variant_id: selectedVariant?.id,
    })

    window.dispatchEvent(
      new CustomEvent("toast", {
        detail: {
          message: lang === "EN" ? "Added to cart" : "Berhasil ditambahkan ke keranjang",
        },
      })
    )

    window.setTimeout(() => setAdding(false), 800)
    return true
  }

  const handleBuyNow = () => {
    const added = handleAddToCart()
    if (added) router.push("/cart")
  }

  const handlePrevImage = () => {
    if (images.length <= 1) return
    setActiveImage((prev) => (prev - 1 + images.length) % images.length)
  }

  const handleNextImage = () => {
    if (images.length <= 1) return
    setActiveImage((prev) => (prev + 1) % images.length)
  }

  const catKey = product?.category?.trim() || ""
  const categoryHuman =
    catKey && categoryByProductKey[catKey] ? categoryLangLabel(categoryByProductKey[catKey], lang) : catKey || "-"

  return (
    <div className="mx-auto max-w-7xl px-4 pb-24 pt-20 sm:px-6">
      <div className="mb-6 flex items-center justify-between gap-3 rounded-2xl border border-gray-100 bg-white px-4 py-3">
        <BrandMark href="/" variant="full" size="sm" />
        <button
          type="button"
          onClick={() => router.back()}
          className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali
        </button>
      </div>
      {/* Breadcrumb */}
      <div className="mb-8 text-sm text-gray-500">
        <Link href="/" className="hover:text-gray-900">Beranda</Link>
        <span className="mx-2">›</span>
        <Link href="/products" className="hover:text-gray-900">Produk</Link>
        {product.category && (
          <>
            <span className="mx-2">›</span>
            <Link href={`/products?category=${encodeURIComponent(catKey)}`} className="hover:text-gray-900">
              {categoryHuman}
            </Link>
          </>
        )}
        <span className="mx-2">›</span>
        <span className="text-gray-900">{name}</span>
      </div>

      <div className="grid items-start gap-10 lg:grid-cols-[96px_1fr_1fr]">
        {/* Thumbnails */}
        <div className="hidden self-start lg:flex lg:flex-col lg:gap-3">
          {images.slice(0, 6).map((img, idx) => {
            const url = pbFile("products", product.id, img)
            const active = idx === activeImage
            return (
              <button
                key={`${img}-${idx}`}
                type="button"
                onClick={() => setActiveImage(idx)}
                className={`h-20 w-20 shrink-0 overflow-hidden rounded-2xl border bg-neutral-200 ${active ? "border-gray-900" : "border-gray-200 hover:border-gray-400"}`}
                aria-label={`Image ${idx + 1}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt={name || "Produk"} className="h-full w-full object-cover object-center" />
              </button>
            )
          })}
        </div>

        {/* Main image — 4:5 + geser kiri/kanan (sentuh) / tombol; tap/klik = zoom (bukan setelah geser). */}
        <div
          className="relative aspect-[4/5] w-full self-start overflow-hidden rounded-3xl border border-gray-100 bg-neutral-200"
          onTouchStart={(e) => {
            if (images.length <= 1) return
            galleryTouchStartX.current = e.touches[0].clientX
          }}
          onTouchEnd={(e) => {
            if (images.length <= 1 || galleryTouchStartX.current == null) return
            const endX = e.changedTouches[0].clientX
            const dx = endX - galleryTouchStartX.current
            galleryTouchStartX.current = null
            if (Math.abs(dx) < 56) return
            gallerySwipeLockUntil.current = Date.now() + 500
            if (dx < 0) handleNextImage()
            else handlePrevImage()
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageUrl}
            alt={name || "Produk"}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
          />
          <button
            type="button"
            onClick={() => {
              if (Date.now() < gallerySwipeLockUntil.current) return
              setZoomOpen(true)
            }}
            className="absolute inset-0 z-10 cursor-zoom-in bg-transparent"
            aria-label={lang === "EN" ? "Zoom product image" : "Perbesar gambar produk"}
          />

          {images.length > 1 && (
            <>
              <button
                type="button"
                onClick={(ev) => {
                  ev.stopPropagation()
                  handlePrevImage()
                }}
                className="absolute left-2 top-1/2 z-20 -translate-y-1/2 rounded-full bg-white/95 p-2.5 text-gray-800 shadow-md hover:bg-white sm:left-4 sm:p-2"
                aria-label={lang === "EN" ? "Previous image" : "Gambar sebelumnya"}
              >
                <ChevronLeft className="h-5 w-5 sm:h-6 sm:w-6" />
              </button>
              <button
                type="button"
                onClick={(ev) => {
                  ev.stopPropagation()
                  handleNextImage()
                }}
                className="absolute right-2 top-1/2 z-20 -translate-y-1/2 rounded-full bg-white/95 p-2.5 text-gray-800 shadow-md hover:bg-white sm:right-4 sm:p-2"
                aria-label={lang === "EN" ? "Next image" : "Gambar berikutnya"}
              >
                <ChevronRight className="h-5 w-5 sm:h-6 sm:w-6" />
              </button>

              <div className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 gap-1.5 rounded-full bg-white/80 px-3 py-2">
                {images.slice(0, 7).map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveImage(idx)}
                    className={`h-2 w-2 rounded-full ${idx === activeImage ? "bg-gray-900" : "bg-gray-300"}`}
                    aria-label={`Go ${idx + 1}`}
                  />
                ))}
              </div>
            </>
          )}
        </div>

        {/* Info */}
        <div>
          {badge ? (
            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
                {badge}
              </span>
            </div>
          ) : null}

          <h1 className="mt-3 text-3xl font-bold text-gray-900">{name}</h1>

          <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm text-gray-600">
            {renderStars(effectiveRating)}
            <span className="font-semibold text-gray-900">{effectiveRating.toFixed(1)}</span>
            <span>
              ({reviewCount.toLocaleString(lang === "EN" ? "en-US" : "id-ID")}{" "}
              {lang === "EN" ? "reviews" : "ulasan"})
            </span>
            <span className="select-none text-gray-300">|</span>
            <span className="min-w-0">
              {lang === "EN" ? "Brand:" : "Merek:"}{" "}
              <span className="font-bold text-gray-900">{product.brand?.trim() || "—"}</span>
            </span>
            <span className="select-none text-gray-300">|</span>
            <span className="text-xs text-gray-500 sm:text-sm">
              SKU:{" "}
              <span className="font-medium text-gray-600">{effectiveSku?.trim() || "—"}</span>
            </span>
          </div>

          <div className="mt-6 border-t pt-6">
            <div className="flex flex-wrap items-baseline gap-4">
              <div className="text-3xl font-bold text-gray-900">
                {needsVariantChoice
                  ? variantPriceMin <= 0
                    ? lang === "EN"
                      ? "Choose a variant for price"
                      : "Pilih varian untuk harga"
                    : variantPriceMin === variantPriceMax
                      ? formatCurrency(variantPriceMin)
                      : lang === "EN"
                        ? `From ${formatCurrency(variantPriceMin)}`
                        : `Mulai ${formatCurrency(variantPriceMin)}`
                  : formatCurrency(effectivePrice)}
              </div>
              {hasDiscount && (
                <>
                  <div className="text-lg text-gray-400 line-through">{formatCurrency(effectiveCompare)}</div>
                  <span className="rounded-full bg-rose-50 px-3 py-1 text-sm font-semibold text-rose-600">-{discountPct}%</span>
                </>
              )}
            </div>

            {hasDiscount && (
              <div className="mt-4 rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-600">
                Hemat {formatCurrency(saved)} dari harga normal
              </div>
            )}

            <ProductVoucherPanel
              productId={product.id}
              lang={lang}
              unitPrice={needsVariantChoice ? variantPriceMin : effectivePrice}
            />

            <div className="mt-6">
              <div className="flex flex-wrap items-center gap-4">
                <div className="text-sm font-semibold text-gray-700">Jumlah</div>

                <div className="inline-flex items-center overflow-hidden rounded-xl border border-gray-200 bg-white">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    disabled={needsVariantChoice}
                    className="px-3 py-2 text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label="Kurangi"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <div className="min-w-12 px-4 py-2 text-center text-sm font-semibold">{qty}</div>
                  <button
                    type="button"
                    onClick={() =>
                      setQty((q) => {
                        const cap = needsVariantChoice ? q : Math.max(1, effectiveStock)
                        return Math.min(q + 1, cap)
                      })
                    }
                    disabled={needsVariantChoice || effectiveStock <= 0 || qty >= effectiveStock}
                    className="px-3 py-2 text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label="Tambah"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div
                className={`mt-3 text-sm font-medium ${
                  needsVariantChoice ? "text-amber-700" : availabilityNow ? availabilityToneClass(availabilityNow) : "text-gray-500"
                }`}
              >
                {needsVariantChoice ? (
                  <>
                    {lang === "EN" ? "Select a variant to see availability" : "Pilih varian untuk melihat ketersediaan"}
                    {listingSt === "preorder" && preorderEta ? (
                      <span className="font-normal text-amber-900/80">
                        {" "}
                        · {lang === "EN" ? "Est.:" : "Estimasi:"} {preorderEta}
                      </span>
                    ) : null}
                  </>
                ) : availabilityNow ? (
                  <>
                    {lang === "EN" ? "Availability" : "Ketersediaan"}: {availabilityLabel(availabilityNow, lang)}
                    {listingSt === "preorder" && preorderEta ? (
                      <span className="font-normal text-amber-900/85">
                        {" "}
                        · {lang === "EN" ? "Est.:" : "Estimasi:"} {preorderEta}
                      </span>
                    ) : null}
                  </>
                ) : null}
              </div>
            </div>

            {variants.length > 0 && (
              <div className="mt-5">
                <div className="mb-2 flex flex-wrap items-center gap-2 text-sm font-semibold text-gray-700">
                  <span>{lang === "EN" ? "Choose variant" : "Pilih varian"}</span>
                  <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">
                    {lang === "EN" ? "Required" : "Wajib"}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {variants.map((variant) => (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => setSelectedVariantId(variant.id)}
                      className={`inline-flex items-center gap-2 rounded-full border px-3 py-2 text-sm ${
                        selectedVariantId === variant.id
                          ? "border-gray-900 bg-gray-900 text-white"
                          : "border-gray-200 bg-white text-gray-700"
                      }`}
                      disabled={Math.max(0, Number(variant.stock) || 0) === 0}
                    >
                      {variant.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={pb.files.getURL(variant as unknown as Record<string, unknown>, variant.image)}
                          alt={variant.value || "Varian"}
                          className="h-5 w-5 rounded-full object-cover"
                        />
                      ) : null}
                      {variant.name}: {variant.value} — {formatCurrency(Number(variant.price_varian) || 0)} ·{" "}
                      {availabilityLabel(
                        listingSt === "preorder"
                          ? "preorder"
                          : availabilityFromUnits(Math.max(0, Number(variant.stock) || 0)),
                        lang
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <AffiliateGuestCheckoutBar en={lang === "EN"} />

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                aria-label="Wishlist"
                onClick={() => void toggle(product.id)}
              >
                <Heart className={`h-5 w-5 ${isWished(product.id) ? "fill-rose-500 text-rose-500" : ""}`} />
              </button>

              <button
                type="button"
                onClick={handleAddToCart}
                disabled={needsVariantChoice || effectiveStock === 0}
                className={`flex-1 inline-flex h-12 min-w-[220px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border px-4 text-sm font-semibold transition ${
                  needsVariantChoice || effectiveStock === 0
                    ? "cursor-not-allowed border-gray-200 bg-gray-100 text-gray-400"
                    : adding
                      ? "border-emerald-600 bg-emerald-600 text-white"
                      : "border-gray-900 bg-white text-gray-900 hover:bg-gray-50"
                }`}
              >
                <ShoppingCart className="h-5 w-5 shrink-0" />
                <span>{adding ? (lang === "EN" ? "Added to Cart" : "Tambah ke Keranjang") : (lang === "EN" ? "Add to Cart" : "Tambah ke Keranjang")}</span>
              </button>

              <button
                type="button"
                onClick={handleBuyNow}
                disabled={needsVariantChoice || effectiveStock === 0}
                className={`flex-1 inline-flex h-12 min-w-[220px] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gray-900 px-4 text-sm font-semibold text-white transition hover:bg-black ${
                  needsVariantChoice || effectiveStock === 0 ? "cursor-not-allowed opacity-60" : ""
                }`}
              >
                <Zap className="h-5 w-5 shrink-0" />
                {lang === "EN" ? "Buy Now" : "Beli Sekarang"}
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                if (typeof window === "undefined") return
                writeChatProductContext({
                  product_id: product.id,
                  product_name: name || (lang === "EN" ? "Product" : "Produk"),
                  product_link: window.location.pathname,
                  product_image_url: imageUrl,
                  product_price: needsVariantChoice
                    ? variantPriceMin > 0
                      ? variantPriceMin
                      : price
                    : effectivePrice,
                })
                openChatWidget()
              }}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-sky-100 bg-sky-50 px-4 py-3 text-sm font-semibold text-sky-900 transition hover:bg-sky-100"
            >
              <MessageCircle className="h-5 w-5 shrink-0" />
              {lang === "EN" ? "Attach this product & open chat" : "Pasang produk ini ke chat & buka percakapan"}
            </button>

            <div className="mt-8 grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4 text-center">
                <Truck className="mx-auto h-5 w-5 text-gray-700" />
                <div className="mt-2 text-sm font-semibold">Gratis Ongkir</div>
                <div className="text-xs text-gray-500">Min. belanja 100rb</div>
              </div>
              <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4 text-center">
                <ShieldCheck className="mx-auto h-5 w-5 text-gray-700" />
                <div className="mt-2 text-sm font-semibold">Garansi Asli</div>
                <div className="text-xs text-gray-500">100% produk original</div>
              </div>
              <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4 text-center">
                <RotateCcw className="mx-auto h-5 w-5 text-gray-700" />
                <div className="mt-2 text-sm font-semibold">Retur Mudah</div>
                <div className="text-xs text-gray-500">7 hari retur gratis</div>
              </div>
            </div>

            <div className="mt-8">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="text-gray-500">Tags:</span>
                {[
                  product.category ? `#${product.category.toLowerCase().replaceAll(" ", "_")}` : null,
                  product.brand ? `#${product.brand.toLowerCase().replaceAll(" ", "_")}` : null,
                  ...labels.map((l) => `#${l}`),
                ]
                  .filter(Boolean)
                  .slice(0, 5)
                  .map((t) => (
                    <span key={t} className="rounded-full border border-gray-200 bg-white px-3 py-1 text-xs text-gray-700">
                      {t}
                    </span>
                  ))}
              </div>

              <div className="mt-4 flex items-center gap-3 text-sm text-gray-500">
                <span>Bagikan:</span>
                <button type="button" className="rounded-lg border border-gray-200 p-2 hover:bg-gray-50" aria-label="Copy link">
                  <Link2 className="h-4 w-4" />
                </button>
              </div>
            </div>

          </div>
        </div>
      </div>

      {zoomOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4"
          onClick={() => setZoomOpen(false)}
        >
          <div className="relative w-full max-w-5xl" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="absolute right-2 top-2 z-10 rounded-full bg-white/90 px-3 py-1 text-sm font-medium text-gray-700 hover:bg-white"
              onClick={() => setZoomOpen(false)}
            >
              {lang === "EN" ? "Close" : "Tutup"}
            </button>
            {images.length > 1 ? (
              <>
                <button
                  type="button"
                  className="absolute left-2 top-1/2 z-10 -translate-y-1/2 rounded-full bg-white/90 p-2.5 text-gray-800 shadow hover:bg-white sm:left-4"
                  aria-label={lang === "EN" ? "Previous image" : "Gambar sebelumnya"}
                  onClick={(e) => {
                    e.stopPropagation()
                    handlePrevImage()
                  }}
                >
                  <ChevronLeft className="h-6 w-6" />
                </button>
                <button
                  type="button"
                  className="absolute right-2 top-1/2 z-10 -translate-y-1/2 rounded-full bg-white/90 p-2.5 text-gray-800 shadow hover:bg-white sm:right-4"
                  aria-label={lang === "EN" ? "Next image" : "Gambar berikutnya"}
                  onClick={(e) => {
                    e.stopPropagation()
                    handleNextImage()
                  }}
                >
                  <ChevronRight className="h-6 w-6" />
                </button>
              </>
            ) : null}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imageUrl} alt={name || "Produk"} className="max-h-[85vh] w-full rounded-2xl bg-white object-contain p-2" />
          </div>
        </div>
      )}

      {/* Deskripsi / Informasi produk — tab (default Deskripsi) + expandable baca selengkapnya */}
      <div className="mt-16">
        <div className="border-b border-gray-200">
          <div className="flex gap-8 sm:gap-14" role="tablist" aria-label={lang === "EN" ? "Product details" : "Detail produk"}>
            <button
              type="button"
              role="tab"
              aria-selected={detailTab === "description"}
              onClick={() => setDetailTab("description")}
              className={`relative pb-3 text-sm font-semibold transition sm:text-base ${
                detailTab === "description"
                  ? "text-gray-900 after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[3px] after:rounded-full after:bg-sky-600"
                  : "text-gray-500 hover:text-gray-800"
              }`}
            >
              {lang === "EN" ? "Description" : "Deskripsi"}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={detailTab === "productInfo"}
              onClick={() => setDetailTab("productInfo")}
              className={`relative pb-3 text-sm font-semibold transition sm:text-base ${
                detailTab === "productInfo"
                  ? "text-gray-900 after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[3px] after:rounded-full after:bg-sky-600"
                  : "text-gray-500 hover:text-gray-800"
              }`}
            >
              {lang === "EN" ? "Product information" : "Informasi Produk"}
            </button>
          </div>
        </div>

        <div className="mt-8">
          {detailTab === "description" ? (
            <div>
              {(() => {
                const body = (desc || (lang === "EN" ? "No description" : "Tidak ada deskripsi")).trimEnd()
                const newlineCount = (body.match(/\n/g) || []).length
                const longEnough = body.length > 220 || newlineCount >= 4
                if (!longEnough) {
                  return (
                    <p className="whitespace-pre-line leading-relaxed text-gray-700">{body}</p>
                  )
                }
                return (
                  <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
                    <div className="px-4 pb-1 pt-4">
                      <p
                        className={`whitespace-pre-line leading-relaxed text-gray-700 ${
                          !descExpanded ? "line-clamp-6" : ""
                        }`}
                      >
                        {body}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDescExpanded((v) => !v)}
                      aria-expanded={descExpanded}
                      className="flex w-full items-center justify-between gap-3 border-t border-gray-100 bg-sky-50/60 px-4 py-3 text-left text-sm font-semibold text-sky-800 transition hover:bg-sky-50"
                    >
                      <span>
                        {descExpanded
                          ? lang === "EN"
                            ? "Show less"
                            : "Tampilkan ringkas"
                          : lang === "EN"
                            ? "Read more"
                            : "Baca Selengkapnya"}
                      </span>
                      <ChevronDown
                        className={`h-5 w-5 shrink-0 text-sky-700 transition-transform duration-200 ${
                          descExpanded ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                  </div>
                )
              })()}
            </div>
          ) : flexibleSpecs.length > 0 ? (
            <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white">
              <div className="grid grid-cols-1 gap-0 sm:grid-cols-2">
                {flexibleSpecs.map((row, idx) => (
                  <div
                    key={`spec-${idx}-${specRowLabel(row, lang)}`}
                    className="flex items-center justify-between border-b border-gray-100 p-4 text-sm"
                  >
                    <span className="text-gray-500">{specRowLabel(row, lang)}</span>
                    <span className="max-w-[55%] text-right font-medium text-gray-900">{specRowValue(row, lang)}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-sm text-gray-500">
              {lang === "EN" ? "No additional product information." : "Belum ada informasi produk tambahan."}
            </p>
          )}
        </div>
      </div>

      {variants.length > 0 && (
        <div className="mt-12">
          <h2 className="text-2xl font-bold">Varian Produk</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {variants.map((variant, index) => (
              <div
                key={`${variant.name}-${variant.value}-${index}`}
                className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700"
              >
                {variant.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={
                      variant.image?.startsWith("data:image/")
                        ? variant.image
                        : pb.files.getURL(variant as unknown as Record<string, unknown>, variant.image || "")
                    }
                    alt={`${variant.name}-${variant.value}`}
                    className="h-7 w-7 rounded-full object-cover"
                  />
                ) : null}
                <span>
                  <span className="font-semibold">{variant.name}:</span> {variant.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Reviews */}
      <div className="mt-16">
        <h2 className="text-2xl font-bold">Ulasan Pembeli</h2>
        <div className="mt-6 grid gap-8 rounded-3xl border border-gray-100 bg-white p-6 lg:grid-cols-[320px_1fr]">
          <div className="rounded-2xl bg-gray-50 p-6 text-center">
            <div className="text-5xl font-extrabold text-gray-900">{effectiveRating.toFixed(1)}</div>
            <div className="mt-2 flex justify-center">{renderStars(effectiveRating)}</div>
            <div className="mt-2 text-sm text-gray-500">{reviewCount.toLocaleString("id-ID")} ulasan</div>
          </div>
          <div className="space-y-4">
            {reviews.length === 0 ? (
              <div className="text-sm text-gray-500">Belum ada ulasan yang ditampilkan.</div>
            ) : (
              reviews.map((review) => (
                <div key={review.id} className="rounded-xl border border-gray-100 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {review.user_avatar ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={review.user_avatar.startsWith("http") ? review.user_avatar : pbFile("users", review.user_id || "", review.user_avatar)}
                          alt={review.user_name || "User"}
                          className="h-9 w-9 rounded-full object-cover"
                        />
                      ) : (
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gray-200 text-xs font-semibold text-gray-700">
                          {(review.user_name || "U").trim().slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <div className="text-sm font-semibold text-gray-900">{review.user_name || "User"}</div>
                        <div>{renderStars(clamp(Number(review.rating) || 0, 0, 5))}</div>
                      </div>
                    </div>
                    <span className="text-xs text-gray-500">{new Date(review.created).toLocaleDateString("id-ID")}</span>
                  </div>
                  <p className="mt-2 text-sm text-gray-700">{review.comment || "-"}</p>
                </div>
              ))
            )}
            {reviewTotalPages > 1 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={reviewPage <= 1}
                  onClick={() => setReviewPage((prev) => Math.max(1, prev - 1))}
                  className="rounded-lg border px-3 py-1 text-sm disabled:opacity-40"
                >
                  Sebelumnya
                </button>
                <span className="text-sm text-gray-600">
                  Halaman {reviewPage} / {reviewTotalPages}
                </span>
                <button
                  type="button"
                  disabled={reviewPage >= reviewTotalPages}
                  onClick={() => setReviewPage((prev) => Math.min(reviewTotalPages, prev + 1))}
                  className="rounded-lg border px-3 py-1 text-sm disabled:opacity-40"
                >
                  Berikutnya
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Related products */}
      <div className="mt-16">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-2xl font-bold">Produk Serupa</h2>
          <Link href="/products" className="text-sm text-gray-500 hover:text-gray-900">
            Lihat semua →
          </Link>
        </div>

        {loadingRelated ? (
          <div className="text-sm text-gray-500">Memuat produk serupa...</div>
        ) : related.length === 0 ? (
          <div className="text-sm text-gray-500">Belum ada produk serupa.</div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((p) => (
              <div key={p.id} className="overflow-hidden rounded-2xl border border-gray-100 bg-white">
                <Link href={`/products/${p.id}`} className="block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={p.image?.[0] ? pbFile("products", p.id, p.image[0]) : "/placeholder.png"}
                    alt={p.name_id || p.name_en || "Produk"}
                    className="aspect-[4/3] w-full object-cover"
                  />
                </Link>
                <div className="p-4">
                  <div className="text-xs font-medium text-gray-500">{p.brand || p.category || "-"}</div>
                  <Link href={`/products/${p.id}`} className="mt-2 block text-sm font-semibold text-gray-900 hover:underline">
                    {lang === "EN" ? p.name_en || p.name_id : p.name_id}
                  </Link>
                  <div className="mt-2 flex items-end justify-between gap-3">
                    <div>
                      <div className="text-base font-bold">{formatCurrency(p.price)}</div>
                      {Number(p.compare_price) > Number(p.price) && (
                        <div className="text-xs text-gray-400 line-through">{formatCurrency(p.compare_price)}</div>
                      )}
                    </div>
                    <button
                      type="button"
                      className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-gray-900 text-white hover:bg-black"
                      aria-label={
                        p.has_variants
                          ? lang === "EN"
                            ? "Open product to choose variant"
                            : "Buka produk untuk pilih varian"
                          : lang === "EN"
                            ? "Add to cart"
                            : "Tambah ke keranjang"
                      }
                      onClick={() => {
                        if (p.has_variants) {
                          router.push(`/products/${p.id}`)
                          window.dispatchEvent(
                            new CustomEvent("toast", {
                              detail: {
                                message:
                                  lang === "EN"
                                    ? "Choose a variant on the product page."
                                    : "Pilih varian di halaman produk.",
                              },
                            })
                          )
                          return
                        }
                        addToCart({
                          id: p.id,
                          product_id: p.id,
                          name: p.name_id || p.name_en || "Produk",
                          brand: p.brand,
                          sku: p.sku,
                          price: Number(p.price) || 0,
                          compare_price: Number(p.compare_price) || 0,
                          image: p.image?.[0],
                          image_collection: "products",
                          image_record_id: p.id,
                          weight: Number(p.weight) || 0,
                          quantity: 1,
                        })
                        window.dispatchEvent(
                          new CustomEvent("toast", {
                            detail: {
                              message: lang === "EN" ? "Added to cart" : "Masuk keranjang",
                            },
                          })
                        )
                      }}
                    >
                      <ShoppingCart className="h-5 w-5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
