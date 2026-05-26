"use client"

import { useEffect, useMemo, useState } from "react"
import { createPortal } from "react-dom"
import Link from "next/link"
import { Heart, MessageCircle, ShoppingCart, Star, X } from "lucide-react"
import { openWhatsAppChat, askWhatsAppAboutProduct } from "@/lib/whatsappStorefront"
import { productUrl } from "@/lib/productSlug"
import { pbFile } from "@/lib/pbImage"
import {
  availabilityBadgeClass,
  availabilityFromUnits,
  availabilityLabel,
  buyerAvailabilityFromListing,
} from "@/lib/productAvailability"
import { normalizeListingStatus } from "@/lib/productSpecs"
import { useWishlist } from "@/context/WishlistContext"

export type ProductCardProduct = {
  id: string
  name_id?: string
  name_en?: string
  price?: number
  compare_price?: number
  image?: string[]
  category?: string
  created?: string
  brand?: string
  rating?: number
  rating_avg?: number
  rating_count?: number
  listing_status?: string
  stock?: number
  total_variant_stock?: number
  label?: string[] | string
  variants?:
    | string
    | {
        id?: string
        name?: string
        value?: string
        image?: string
        price_varian?: number
        compare_price_varian?: number
        stock?: number
      }[]
}

const formatCurrency = (value?: number) => `Rp ${(value || 0).toLocaleString("id-ID")}`

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))

const getBadgeText = (labels: string[], hasDiscount: boolean) => {
  // Match screenshot preference: Promo > New > Best Seller > Exclusive
  if (hasDiscount || labels.includes("promo")) return "Promo"
  if (labels.includes("new")) return "New"
  if (labels.includes("best_seller")) return "Best Seller"
  if (labels.includes("exclusive")) return "Exclusive"
  return ""
}

type ParsedVariant = {
  id: string
  name: string
  value: string
  image?: string
  price_varian: number
  compare_price_varian: number
  stock: number
}

const parseVariants = (raw: ProductCardProduct["variants"]): ParsedVariant[] => {
  if (!raw) return []
  if (Array.isArray(raw)) {
    return raw
      .map((item) => ({
        id: typeof item?.id === "string" ? item.id : "",
        name: typeof item?.name === "string" ? item.name : "",
        value: typeof item?.value === "string" ? item.value : "",
        image: typeof item?.image === "string" ? item.image : "",
        price_varian: Math.max(0, Number(item?.price_varian) || 0),
        compare_price_varian: Math.max(0, Number(item?.compare_price_varian) || 0),
        stock: Math.max(0, Number(item?.stock) || 0),
      }))
      .filter((v) => v.name && v.value)
  }
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw) as ProductCardProduct["variants"]
      return parseVariants(parsed)
    } catch {
      return []
    }
  }
  return []
}

export default function ProductCard({
  product,
  lang,
  categoryLabel,
  viewMode = "grid",
  onAddToCart,
}: {
  product: ProductCardProduct
  lang: "EN" | "ID" | string
  /** Label tampilan; jika ada, mengganti slug products.category untuk teks kartu */
  categoryLabel?: string
  viewMode?: "grid" | "list"
  onAddToCart?: (payload?: {
    variant_id?: string
    price?: number
    image?: string
    image_collection?: "products" | "product_variants"
    image_record_id?: string
    stock?: number
  }) => void
}) {
  const { isWished, toggle } = useWishlist()

  const name = lang === "EN" ? product.name_en || product.name_id : product.name_id
  const basePrice = Number(product.price) || 0
  const compare = Number(product.compare_price) || 0

  const labels = Array.isArray(product.label)
    ? product.label
    : typeof product.label === "string" && product.label
      ? [product.label]
      : []

  const variants = parseVariants(product.variants)
  const [selectedVariantId, setSelectedVariantId] = useState("")
  const [variantModalOpen, setVariantModalOpen] = useState(false)
  const [modalVariantId, setModalVariantId] = useState("")
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!variantModalOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setVariantModalOpen(false)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [variantModalOpen])

  const selectedVariant = useMemo(
    () => variants.find((variant) => variant.id && variant.id === selectedVariantId) || null,
    [selectedVariantId, variants]
  )
  /** Stok pusat pada record produk — jangan pakai sebagai sumber utama jika ada varian */
  const centralStockRaw = Math.max(0, Number(product.stock) || 0)
  /** Jumlah stok dari data varian di kartu (JSON / expand) */
  const totalVariantSellable =
    variants.length > 0
      ? variants.reduce((acc, v) => acc + Math.max(0, Number(v.stock) || 0), 0)
      : 0
  /** Fallback PB jumlah stok varian (jika array belum terisi) */
  const totalVariantFromRecord = Math.max(0, Number(product.total_variant_stock) || 0)
  const effectiveVariantPool =
    variants.length > 0 ? Math.max(totalVariantSellable, totalVariantFromRecord) : 0

  const productSellable = variants.length > 0 ? effectiveVariantPool : centralStockRaw
  const listingPreorder = normalizeListingStatus(product.listing_status) === "preorder"
  const showAsSoldOut = !listingPreorder && productSellable <= 0
  const aggregateAvailability = buyerAvailabilityFromListing({
    listingPreorder,
    units: productSellable,
  })

  const variantPrices = variants.map((v) => v.price_varian).filter((n) => n > 0)
  const variantMin = variantPrices.length ? Math.min(...variantPrices) : basePrice
  const variantMax = variantPrices.length ? Math.max(...variantPrices) : basePrice
  const price =
    variants.length > 0 ? (selectedVariant ? selectedVariant.price_varian : variantMin || basePrice) : basePrice
  const variantCompare = (v: ParsedVariant) => {
    const vc = v.compare_price_varian
    if (vc > 0) return vc
    return compare
  }
  const hasDiscount =
    variants.length > 0
      ? selectedVariant
        ? variantCompare(selectedVariant) > selectedVariant.price_varian && selectedVariant.price_varian > 0
        : variants.some((v) => variantCompare(v) > v.price_varian && v.price_varian > 0)
      : compare > basePrice && basePrice > 0
  const discountPct = (() => {
    if (!hasDiscount) return 0
    if (variants.length === 0) {
      return clamp(Math.round(((compare - basePrice) / compare) * 100), 1, 99)
    }
    if (selectedVariant) {
      const c = variantCompare(selectedVariant)
      const p = selectedVariant.price_varian
      if (c <= 0 || p <= 0 || c <= p) return 0
      return clamp(Math.round(((c - p) / c) * 100), 1, 99)
    }
    let best = 0
    for (const v of variants) {
      const c = variantCompare(v)
      const p = v.price_varian
      if (c > p && p > 0) best = Math.max(best, Math.round(((c - p) / c) * 100))
    }
    return clamp(best || 1, 1, 99)
  })()
  const strikeCompareDisplay =
    variants.length > 0
      ? selectedVariant
        ? variantCompare(selectedVariant)
        : Math.max(compare, ...variants.map((v) => variantCompare(v)))
      : compare
  const leftBadge = getBadgeText(labels, hasDiscount)
  const categoryLine =
    product.brand || categoryLabel?.trim() || product.category || "-"

  const rating = Number(product.rating_avg ?? product.rating) || 0
  const imageUrl = (() => {
    if (selectedVariant?.image) {
      if (
        selectedVariant.image.startsWith("http://") ||
        selectedVariant.image.startsWith("https://") ||
        selectedVariant.image.startsWith("data:image/")
      ) {
        return selectedVariant.image
      }
      if (selectedVariant.id) {
        return pbFile("product_variants", selectedVariant.id, selectedVariant.image)
      }
    }
    return product.image?.[0] ? pbFile("products", product.id, product.image[0]) : "/placeholder.png"
  })()
  const isList = viewMode === "list"

  const variantHint =
    variants.length > 0
      ? lang === "EN"
        ? `${variants.length} variant${variants.length > 1 ? "s" : ""}`
        : `${variants.length} varian`
      : ""

  return (
    <div className={`group relative overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm transition hover:shadow-md ${isList ? "flex items-stretch gap-4 p-3" : "flex h-full flex-col"}`}>
      <div className={`relative shrink-0 overflow-hidden bg-gray-100 ${isList ? "h-[100px] w-[100px] rounded-xl" : "aspect-square w-full"}`}>
        <Link href={{productUrl(product)}} className="block h-full w-full">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageUrl}
            alt={name || "Product"}
            className="block h-full w-full object-contain object-center p-2 transition-transform duration-300 group-hover:scale-[1.02]"
          />
        </Link>

        <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-2">
          {leftBadge && (
            <span className="pointer-events-auto inline-flex items-center rounded-full border border-gray-200 bg-white/90 px-3 py-1 text-xs font-semibold text-gray-700">
              {leftBadge}
            </span>
          )}

          {hasDiscount && (
            <span className="pointer-events-auto inline-flex items-center rounded-full bg-rose-500 px-3 py-1 text-xs font-semibold text-white">
              -{discountPct}%
            </span>
          )}
        </div>

        <button
          type="button"
          className="absolute bottom-3 right-3 inline-flex h-10 w-10 items-center justify-center rounded-full border bg-white text-gray-700 shadow-sm transition hover:bg-gray-50"
          aria-label="Wishlist"
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            void toggle(product.id)
          }}
        >
          <Heart className={`h-5 w-5 ${isWished(product.id) ? "fill-rose-500 text-rose-500" : ""}`} />
        </button>
      </div>

      <div className={`flex min-h-0 flex-col ${isList ? "min-w-0 flex-1 py-1 pr-1" : "flex-1 p-4"}`}>
        <p className="truncate text-[11px] font-semibold uppercase tracking-wide text-gray-400">{categoryLine}</p>

        <Link href={{productUrl(product)}} className="mt-1 block">
          <h3
            className={`line-clamp-2 font-semibold leading-snug text-gray-900 group-hover:underline ${
              isList ? "text-sm" : "min-h-[2.75rem] text-sm"
            }`}
          >
            {name || (lang === "EN" ? "Product" : "Produk")}
          </h3>
        </Link>

        <div className="mt-2 flex min-h-[26px] items-center justify-between gap-2 text-xs text-gray-500">
          <div className="flex min-w-0 items-center gap-1">
            <Star className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-400" />
            <span className="font-medium text-gray-700">{rating.toFixed(1)}</span>
            <span className="text-gray-400">({Math.max(0, Number(product.rating_count) || 0)})</span>
          </div>
          <span
            className={`shrink-0 whitespace-nowrap font-semibold ${availabilityBadgeClass(
              showAsSoldOut ? "out_of_stock" : aggregateAvailability,
            )} rounded-full px-2 py-0.5 text-[10px] ring-1`}
          >
            {availabilityLabel(showAsSoldOut ? "out_of_stock" : aggregateAvailability, lang === "EN" ? "EN" : "ID")}
          </span>
        </div>

        <div className={`mt-2 ${isList ? "" : "min-h-[3.25rem]"}`}>
          {variants.length > 0 ? (
            <div className="space-y-1.5">
              <p className="text-[10px] font-medium text-gray-400">
                {lang === "EN" ? "Variants" : "Varian"} · {variantHint}
              </p>
              <div className="flex flex-wrap gap-1">
                {variants.slice(0, 2).map((variant, idx) => (
                  <button
                    type="button"
                    key={`${variant.name}-${variant.value}-${idx}`}
                    onClick={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                      if (!variant.id) return
                      setSelectedVariantId((prev) => (prev === variant.id ? "" : variant.id))
                    }}
                    className={`inline-flex max-w-full items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                      selectedVariantId === variant.id
                        ? "border-gray-800 bg-gray-900 text-white"
                        : "border-gray-200 bg-gray-50 text-gray-600 hover:border-gray-300"
                    }`}
                  >
                    {variant.image ? (
                      <img
                        src={
                          variant.image.startsWith("http://") ||
                          variant.image.startsWith("https://") ||
                          variant.image.startsWith("data:image/")
                            ? variant.image
                            : variant.id
                              ? pbFile("product_variants", variant.id, variant.image)
                              : variant.image
                        }
                        alt=""
                        className="h-3 w-3 shrink-0 rounded-full object-cover"
                      />
                    ) : null}
                    <span className="truncate">
                      {variant.name}: {variant.value}
                    </span>
                  </button>
                ))}
                {variants.length > 2 ? (
                  <span className="inline-flex items-center rounded-full border border-gray-200 bg-gray-50 px-2 py-0.5 text-[10px] text-gray-500">
                    +{variants.length - 2}
                  </span>
                ) : null}
              </div>
            </div>
          ) : (
            !isList && <div className="h-[3.25rem]" aria-hidden />
          )}
        </div>

        <div className={`flex items-end justify-between gap-3 ${isList ? "mt-3" : "mt-auto pt-3"}`}>
          <div className="min-h-[2.75rem] min-w-0">
            <p className="text-base font-bold leading-tight text-gray-900">
              {variants.length > 0 && !selectedVariant
                ? variantMin <= 0
                  ? lang === "EN"
                    ? "From —"
                    : "Mulai —"
                  : variantMin !== variantMax
                    ? `${lang === "EN" ? "From" : "Mulai"} ${formatCurrency(variantMin)}`
                    : formatCurrency(variantMin)
                : formatCurrency(price)}
            </p>
            <p className="min-h-[1rem] text-xs leading-4 text-gray-400 line-through">
              {hasDiscount && strikeCompareDisplay > price ? formatCurrency(strikeCompareDisplay) : "\u00a0"}
            </p>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
              if (variants.length > 0) {
                if (showAsSoldOut) return
                const preferred =
                  selectedVariantId &&
                  variants.some((v) => v.id === selectedVariantId && v.stock > 0)
                    ? selectedVariantId
                    : variants.find((v) => v.stock > 0)?.id || ""
                setModalVariantId(preferred)
                setVariantModalOpen(true)
                return
              }
              if (centralStockRaw <= 0) return
              onAddToCart?.({
                price: basePrice,
                image: product.image?.[0],
                image_collection: "products",
                image_record_id: product.id,
                stock: centralStockRaw,
              })
            }}
            disabled={variants.length > 0 ? showAsSoldOut : centralStockRaw <= 0}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gray-900 text-white transition hover:bg-black disabled:cursor-not-allowed disabled:bg-gray-300"
            aria-label={lang === "EN" ? "Add to cart" : "Tambah ke keranjang"}
          >
            <ShoppingCart className="h-5 w-5" />
          </button>
        </div>

        <button
          type="button"
          className="mt-2 flex w-full shrink-0 items-center justify-center gap-2 rounded-xl border border-sky-100 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-900 shadow-sm transition hover:border-sky-200 hover:bg-sky-100"
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            askWhatsAppAboutProduct(
              {
                product_id: product.id,
                product_name: name || (lang === "EN" ? "Product" : "Produk"),
                product_link: {productUrl(product)},
                product_image_url: imageUrl,
                product_price: price,
              },
              lang,
            )
          }}
        >
          <MessageCircle className="h-4 w-4 shrink-0" />
          {lang === "EN" ? "Ask via WhatsApp" : "Tanya via WhatsApp"}
        </button>
      </div>

      {mounted &&
        variantModalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[220] flex items-end justify-center bg-black/50 p-4 sm:items-center"
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-card-variant-title"
            onClick={() => setVariantModalOpen(false)}
          >
            <div
              className="max-h-[85vh] w-full max-w-md overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
                <h2 id="product-card-variant-title" className="text-sm font-semibold text-gray-900">
                  {lang === "EN" ? "Choose variant" : "Pilih varian"}
                </h2>
                <button
                  type="button"
                  className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
                  aria-label={lang === "EN" ? "Close" : "Tutup"}
                  onClick={() => setVariantModalOpen(false)}
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <p className="border-b border-gray-50 px-4 py-2 text-xs text-gray-500 line-clamp-2">
                {name || (lang === "EN" ? "Product" : "Produk")}
              </p>
              <div className="max-h-[min(50vh,360px)] overflow-y-auto px-3 py-2">
                {variants.map((v, idx) => {
                  const available = listingPreorder || v.stock > 0
                  const vAv = listingPreorder ? "preorder" : availabilityFromUnits(v.stock)
                  const chosen = modalVariantId === v.id
                  return (
                    <button
                      key={v.id || `${v.name}-${v.value}-${idx}`}
                      type="button"
                      disabled={!available || !v.id}
                      onClick={() => available && v.id && setModalVariantId(v.id)}
                      className={`mb-2 flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm transition ${
                        !available || !v.id
                          ? "cursor-not-allowed border-gray-100 bg-gray-50 text-gray-400"
                          : chosen
                            ? "border-gray-900 bg-gray-900 text-white"
                            : "border-gray-200 bg-white text-gray-800 hover:border-gray-400"
                      }`}
                    >
                      {v.image && v.id ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={
                            v.image.startsWith("http://") ||
                            v.image.startsWith("https://") ||
                            v.image.startsWith("data:image/")
                              ? v.image
                              : pbFile("product_variants", v.id, v.image)
                          }
                          alt=""
                          className="h-10 w-10 shrink-0 rounded-lg object-cover"
                        />
                      ) : (
                        <div className="h-10 w-10 shrink-0 rounded-lg bg-gray-100" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="font-medium">
                          {v.name}: {v.value}
                        </div>
                        <div className={`text-xs ${chosen ? "text-white/80" : "text-gray-500"}`}>
                          {formatCurrency(v.price_varian)} · {availabilityLabel(vAv, lang === "EN" ? "EN" : "ID")}
                        </div>
                      </div>
                    </button>
                  )
                })}
              </div>
              <div className="flex gap-2 border-t border-gray-100 p-4">
                <button
                  type="button"
                  className="flex-1 rounded-xl border border-gray-200 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                  onClick={() => setVariantModalOpen(false)}
                >
                  {lang === "EN" ? "Cancel" : "Batal"}
                </button>
                <button
                  type="button"
                  className="flex-1 rounded-xl bg-gray-900 py-2.5 text-sm font-semibold text-white hover:bg-black disabled:cursor-not-allowed disabled:bg-gray-300"
                  disabled={!modalVariantId}
                  onClick={() => {
                    const v = variants.find((x) => x.id === modalVariantId)
                    if (!v || v.stock <= 0 || !v.id) {
                      window.alert(
                        lang === "EN" ? "Please select an available variant." : "Pilih varian yang tersedia."
                      )
                      return
                    }
                    onAddToCart?.({
                      variant_id: v.id,
                      price: v.price_varian,
                      image: v.image || undefined,
                      image_collection: "product_variants",
                      image_record_id: v.id,
                      stock: v.stock,
                    })
                    setSelectedVariantId(v.id)
                    setVariantModalOpen(false)
                    window.dispatchEvent(
                      new CustomEvent("toast", {
                        detail: {
                          message: lang === "EN" ? "Added to cart" : "Berhasil ditambahkan ke keranjang",
                        },
                      })
                    )
                  }}
                >
                  {lang === "EN" ? "Save" : "Simpan"}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  )
}
