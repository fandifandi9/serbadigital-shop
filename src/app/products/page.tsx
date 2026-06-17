"use client"

import { Suspense, useEffect, useMemo, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { PB_URL } from "@/lib/pocketbase"
import type { CategoryRecord } from "@/lib/categories"
import {
  categoryLangLabel,
  categoryProductKey,
  escapePbString,
  fetchActiveCategoriesSorted,
} from "@/lib/categories"
import { useApp } from "@/context/AppContext"
import { useCart } from "@/context/CartContext"
import ProductCard, { type ProductCardProduct } from "@/components/ProductCard"
import ScrollReveal from "@/components/home/ScrollReveal"
import { captureAffiliateRefFromUrl } from "@/lib/affiliateReferral"
import { buildCartItemId } from "@/lib/cartStock"
import { Grid3X3, List, Search, SlidersHorizontal, X } from "lucide-react"
import ProductFiltersPanel from "@/components/products/ProductFiltersPanel"

type Product = ProductCardProduct & {
  compare_price?: number
  stock?: number
  sku?: string
  weight?: number
  brand?: string
  rating?: number
  rating_avg?: number
  rating_count?: number
  total_variant_stock?: number
  label?: string[] | string
  variants?: { id: string; name?: string; value?: string; image?: string; sku_varian?: string; stock?: number; price_varian?: number }[]
  display_price?: number
}

type ReviewListItem = {
  id: string
  product_id?: string
  variant_id?: string
  rating?: number
}

type ProductsListResponse = {
  page: number
  perPage: number
  totalPages: number
  totalItems: number
  items: Product[]
}

type SortKey = "popular" | "newest" | "price_asc" | "price_desc"

function ProductsPageContent() {
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [totalItems, setTotalItems] = useState(0)
  const [totalPages, setTotalPages] = useState(1)

  const { lang } = useApp()
  const { addToCart } = useCart()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  useEffect(() => {
    captureAffiliateRefFromUrl(searchParams.toString())
  }, [searchParams])

  const [q, setQ] = useState("")

  const allCategoryLabel = lang === "EN" ? "All" : "Semua"
  const [categoryCatalog, setCategoryCatalog] = useState<CategoryRecord[]>([])
  const [legacyCategoryKeys, setLegacyCategoryKeys] = useState<string[]>([])
  const [activeCategory, setActiveCategory] = useState<string>("All")

  const [brandOptions, setBrandOptions] = useState<string[]>([])
  const [selectedBrands, setSelectedBrands] = useState<string[]>([])

  const [selectedLabels, setSelectedLabels] = useState<string[]>([])
  const [ratingMin, setRatingMin] = useState<number | null>(null)

  const [priceMin, setPriceMin] = useState<string>("")
  const [priceMax, setPriceMax] = useState<string>("")

  const [sort, setSort] = useState<SortKey>("popular")
  const [page, setPage] = useState(1)
  const perPage = 12

  const [view, setView] = useState<"grid" | "list">("grid")
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)

  useEffect(() => {
    if (!mobileFiltersOpen) return
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = prev
    }
  }, [mobileFiltersOpen])

  const gridColsClass = view === "grid" ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5" : "grid-cols-1"

  useEffect(() => {
    void (async () => {
      const list = await fetchActiveCategoriesSorted()
      setCategoryCatalog(list)
    })()
  }, [])

  useEffect(() => {
    const raw = searchParams.get("category")?.trim()
    if (!raw) {
      setActiveCategory("All")
      return
    }
    let decoded = raw
    try {
      decoded = decodeURIComponent(raw)
    } catch {
      decoded = raw
    }
    setActiveCategory(decoded)
    setLegacyCategoryKeys((prev) => (prev.includes(decoded) ? prev : [...prev, decoded]))
  }, [searchParams])

  const categoryLabelMap = useMemo(() => {
    const m = new Map<string, string>()
    m.set("All", allCategoryLabel)
    for (const c of categoryCatalog) {
      m.set(categoryProductKey(c), categoryLangLabel(c, lang))
    }
    for (const k of legacyCategoryKeys) {
      if (!m.has(k)) m.set(k, k)
    }
    return m
  }, [categoryCatalog, legacyCategoryKeys, lang, allCategoryLabel])

  const categoryPillRows = useMemo(() => {
    const rows: { value: string; label: string }[] = [{ value: "All", label: allCategoryLabel }]
    const seen = new Set<string>(["All"])
    for (const c of categoryCatalog) {
      const v = categoryProductKey(c)
      if (seen.has(v)) continue
      seen.add(v)
      rows.push({ value: v, label: categoryLangLabel(c, lang) })
    }
    for (const k of legacyCategoryKeys) {
      if (seen.has(k)) continue
      seen.add(k)
      rows.push({ value: k, label: k })
    }
    return rows
  }, [categoryCatalog, legacyCategoryKeys, lang, allCategoryLabel])

  const selectCategory = (value: string) => {
    setActiveCategory(value)
    setPage(1)
    const base = pathname || "/products"
    if (value === "All") {
      router.replace(base, { scroll: false })
    } else {
      router.replace(`${base}?category=${encodeURIComponent(value)}`, { scroll: false })
    }
  }

  const filterPanelProps = useMemo(
    () => ({
      lang,
      categoryPillRows,
      activeCategory,
      onSelectCategory: selectCategory,
      priceMin,
      priceMax,
      onPriceMin: setPriceMin,
      onPriceMax: setPriceMax,
      brandOptions,
      selectedBrands,
      onToggleBrand: (b: string) =>
        setSelectedBrands((prev) => (prev.includes(b) ? prev.filter((x) => x !== b) : [...prev, b])),
      ratingMin,
      onRatingMin: setRatingMin,
      selectedLabels,
      onToggleLabel: (label: string) =>
        setSelectedLabels((prev) =>
          prev.includes(label) ? prev.filter((x) => x !== label) : [...prev, label],
        ),
      onResetPage: () => setPage(1),
    }),
    [
      lang,
      categoryPillRows,
      activeCategory,
      priceMin,
      priceMax,
      brandOptions,
      selectedBrands,
      ratingMin,
      selectedLabels,
      pathname,
      router,
    ],
  )

  const sortQuery = useMemo(() => {
    // PocketBase only supports sort by fields. We'll map:
    // - popular => created desc (fallback)
    // - newest => created desc
    // - price asc/desc
    switch (sort) {
      case "price_asc":
        return "price"
      case "price_desc":
        return "-price"
      case "newest":
        return "-created"
      case "popular":
      default:
        return "-created"
    }
  }, [sort])

  const filterQuery = useMemo(() => {
    const parts: string[] = ["is_active = true"]

    if (activeCategory !== "All") {
      parts.push(`category = "${escapePbString(activeCategory)}"`)
    }

    if (selectedBrands.length > 0) {
      const brandFilters = selectedBrands
        .map((b) => b.replaceAll('"', "\\\""))
        .map((b) => `brand = "${b}"`)
        .join(" || ")
      parts.push(`(${brandFilters})`)
    }

    if (selectedLabels.length > 0) {
      // PocketBase: multi-select membership operator `?=`
      const labelFilters = selectedLabels
        .map((l) => l.replaceAll('"', "\\\""))
        .map((l) => `label ?= "${l}"`)
        .join(" || ")
      parts.push(`(${labelFilters})`)
    }

    if (ratingMin !== null) {
      parts.push(`rating >= ${ratingMin}`)
    }

    const minNum = Number(priceMin)
    const maxNum = Number(priceMax)
    if (Number.isFinite(minNum) && minNum > 0) parts.push(`price >= ${minNum}`)
    if (Number.isFinite(maxNum) && maxNum > 0) parts.push(`price <= ${maxNum}`)

    if (q.trim()) {
      // Use PB contains operator ~
      const escaped = q.trim().replaceAll('"', "\\\"")
      parts.push(`(name_id ~ "${escaped}" || name_en ~ "${escaped}" || category ~ "${escaped}" || sku ~ "${escaped}")`)
    }

    return parts.join(" && ")
  }, [activeCategory, priceMax, priceMin, q, ratingMin, selectedBrands, selectedLabels])

  useEffect(() => {
    let isMounted = true

    const load = async () => {
      const controller = new AbortController()
      const timeoutId = window.setTimeout(() => controller.abort(), 10000)

      try {
        setError("")

        const query = new URLSearchParams({
          page: String(page),
          perPage: String(perPage),
          filter: filterQuery,
          sort: sortQuery,
        })

        const response = await fetch(`${PB_URL}/api/collections/products/records?${query.toString()}`, {
          method: "GET",
          signal: controller.signal,
          cache: "no-store",
        })

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`)
        }

        const res = (await response.json()) as ProductsListResponse

        const ids = (res.items || []).map((x) => x.id).filter(Boolean)
        let variantMap: Record<string, Product["variants"]> = {}
        const variantToProductMap: Record<string, string> = {}
        if (ids.length > 0) {
          const filter = ids.map((pid) => `product_id = "${pid}"`).join(" || ")
          try {
            const variantRes = await fetch(
              `${PB_URL}/api/collections/product_variants/records?perPage=200&sort=sort_order,created&filter=${encodeURIComponent(`(${filter}) && is_active = true`)}`,
              { method: "GET", signal: controller.signal, cache: "no-store" }
            )
            if (variantRes.ok) {
              const parsed = (await variantRes.json()) as {
                items?: Array<{
                  id: string
                  product_id?: string
                  name?: string
                  value?: string
                  image?: string
                  sku_varian?: string
                  stock?: number
                  price_varian?: number
                  compare_price_varian?: number
                }>
              }
              for (const v of parsed.items || []) {
                const key = v.product_id || ""
                if (!key) continue
                if (!variantMap[key]) variantMap[key] = []
                variantMap[key]?.push(v)
                variantToProductMap[v.id] = key
              }
            }
          } catch {
            variantMap = {}
          }
        }

        const ratingSummaryByProduct: Record<string, { total: number; count: number }> = {}
        if (ids.length > 0) {
          const productFilter = ids.map((pid) => `product_id = "${pid}"`).join(" || ")
          const variantIds = Object.keys(variantToProductMap)
          const variantFilter =
            variantIds.length > 0
              ? ` || (${variantIds.map((variantId) => `variant_id = "${variantId}"`).join(" || ")})`
              : ""
          const reviewFilter = `(is_visible = true) && ((${productFilter})${variantFilter})`

          try {
            const reviewsRes = await fetch(
              `${PB_URL}/api/collections/reviews/records?perPage=200&fields=id,product_id,variant_id,rating&filter=${encodeURIComponent(reviewFilter)}`,
              { method: "GET", signal: controller.signal, cache: "no-store" }
            )
            if (reviewsRes.ok) {
              const parsed = (await reviewsRes.json()) as { items?: ReviewListItem[] }
              for (const review of parsed.items || []) {
                const directProductId = (review.product_id || "").trim()
                const viaVariantProductId = review.variant_id ? variantToProductMap[review.variant_id] || "" : ""
                const productId = directProductId || viaVariantProductId
                if (!productId) continue
                if (!ratingSummaryByProduct[productId]) {
                  ratingSummaryByProduct[productId] = { total: 0, count: 0 }
                }
                ratingSummaryByProduct[productId].total += Number(review.rating) || 0
                ratingSummaryByProduct[productId].count += 1
              }
            }
          } catch {
            // no-op, fallback to product cached fields
          }
        }

        if (!isMounted) return
        setProducts(
          (res.items || []).map((item) => {
            const variantRows = variantMap[item.id] || []
            const minVariantPrice =
              variantRows
                .map((variant) => Number((variant as { price_varian?: number }).price_varian) || 0)
                .filter((priceValue) => priceValue > 0)
                .sort((a, b) => a - b)[0] || 0
            const fallbackPrice = Number(item.price) || 0
            return {
              ...item,
              variants: variantRows,
              display_price: minVariantPrice > 0 ? minVariantPrice : fallbackPrice,
              rating_avg:
                (ratingSummaryByProduct[item.id]?.count || 0) > 0
                  ? Number(
                      (
                        (ratingSummaryByProduct[item.id].total || 0) /
                        Math.max(1, ratingSummaryByProduct[item.id].count || 0)
                      ).toFixed(2)
                    )
                  : Number(item.rating_avg ?? item.rating) || 0,
              rating_count:
                (ratingSummaryByProduct[item.id]?.count || 0) > 0
                  ? ratingSummaryByProduct[item.id].count
                  : Number(item.rating_count) || 0,
              total_variant_stock:
                variantRows.length > 0
                  ? variantRows.reduce((acc, variant) => acc + Math.max(0, Number(variant.stock) || 0), 0)
                  : Math.max(0, Number(item.stock) || 0),
            }
          })
        )
        setTotalItems(Number(res.totalItems) || 0)
        setTotalPages(Number(res.totalPages) || 1)

        const brands = new Set<string>()
        const catBatch = new Set<string>()
        for (const item of res.items || []) {
          if (item.category?.trim()) catBatch.add(item.category.trim())
          if (item.brand?.trim()) brands.add(item.brand.trim())
        }
        if (catBatch.size > 0) {
          setLegacyCategoryKeys((prev) => {
            const merged = new Set(prev)
            for (const k of catBatch) merged.add(k)
            return Array.from(merged)
          })
        }
        setBrandOptions((prev) => {
          const byKey = new Map<string, string>()
          for (const b of [...prev, ...brands]) {
            const trimmed = b.trim()
            if (!trimmed) continue
            const key = trimmed.toLowerCase()
            if (!byKey.has(key)) byKey.set(key, trimmed)
          }
          return Array.from(byKey.values()).sort((a, b) => a.localeCompare(b, "id"))
        })
      } catch (err) {
        console.error("ERROR LOAD PRODUCTS:", err)

        if (!isMounted) return
        setProducts([])
        setTotalItems(0)
        setTotalPages(1)
        setError(
          lang === "EN"
            ? "Failed to load products. Please try again."
            : "Produk gagal dimuat. Silakan coba lagi."
        )
      } finally {
        clearTimeout(timeoutId)
        if (isMounted) {
          setLoading(false)
        }
      }
    }

    void load()

    return () => {
      isMounted = false
    }
  }, [lang, page, perPage, filterQuery, sortQuery])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p>{lang === "EN" ? "Loading..." : "Memuat..."}</p>
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-[1680px] px-4 pb-16 pt-2 sm:px-6 sm:pt-4 lg:px-8">
      <div className="mb-5 sm:mb-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-400">Explore Collection</p>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{lang === "EN" ? "All Products" : "Semua Produk"}</h1>

        <div className="mt-4 max-w-2xl">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              value={q}
              onChange={(e) => {
                setQ(e.target.value)
                setPage(1)
              }}
              placeholder={lang === "EN" ? "Search products, brands, categories..." : "Cari produk, brand, kategori..."}
              className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-11 pr-4 text-sm outline-none focus:border-gray-400"
            />
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {categoryPillRows.map((row) => (
              <button
                key={row.value}
                type="button"
                onClick={() => selectCategory(row.value)}
                className={`rounded-full border px-4 py-2 text-sm transition ${
                  activeCategory === row.value
                    ? "border-gray-900 bg-gray-900 text-white"
                    : "border-gray-200 bg-white text-gray-700 hover:border-gray-400"
                }`}
              >
                {row.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <ScrollReveal delayMs={80} className="hidden lg:block">
        <aside>
          <ProductFiltersPanel {...filterPanelProps} />
        </aside>
        </ScrollReveal>

        <section>
          {mobileFiltersOpen ? (
            <div className="fixed inset-0 z-[200] lg:hidden" role="dialog" aria-modal="true">
              <button
                type="button"
                className="absolute inset-0 bg-black/45"
                aria-label={lang === "EN" ? "Close filters" : "Tutup filter"}
                onClick={() => setMobileFiltersOpen(false)}
              />
              <div className="absolute inset-x-0 bottom-0 flex max-h-[min(88vh,720px)] flex-col rounded-t-2xl border-t border-gray-200 bg-white shadow-2xl">
                <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
                  <h2 className="text-base font-semibold text-gray-900">
                    {lang === "EN" ? "Filters" : "Filter"}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setMobileFiltersOpen(false)}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-gray-600 hover:bg-gray-100"
                    aria-label={lang === "EN" ? "Close" : "Tutup"}
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-2">
                  <ProductFiltersPanel {...filterPanelProps} className="border-0 p-4 shadow-none" />
                </div>
                <div className="border-t border-gray-100 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                  <button
                    type="button"
                    onClick={() => setMobileFiltersOpen(false)}
                    className="w-full rounded-xl bg-gray-900 py-3 text-sm font-semibold text-white"
                  >
                    {lang === "EN" ? "Apply filters" : "Terapkan filter"}
                  </button>
                </div>
              </div>
            </div>
          ) : null}
          <ScrollReveal delayMs={60}>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm text-gray-600">
              <span className="font-semibold text-gray-900">{totalItems}</span>{" "}{lang === "EN" ? "products found" : "produk ditemukan"}
            </div>

            <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto sm:gap-3">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(true)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-800 lg:hidden"
              >
                <SlidersHorizontal className="h-4 w-4" />
                {lang === "EN" ? "Filter" : "Filter"}
              </button>
              <div className="flex min-w-0 flex-1 items-center gap-2 text-sm text-gray-600 sm:flex-initial">
                <span className="hidden sm:inline">{lang === "EN" ? "Sort by:" : "Urutkan:"}</span>
                <select
                  value={sort}
                  onChange={(e) => {
                    setSort(e.target.value as SortKey)
                    setPage(1)
                  }}
                  className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm"
                >
                  <option value="popular">Most Popular</option>
                  <option value="newest">Newest</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                </select>
              </div>

              <div className="flex overflow-hidden rounded-xl border border-gray-200">
                <button
                  type="button"
                  onClick={() => setView("grid")}
                  className={`px-3 py-2 ${view === "grid" ? "bg-gray-900 text-white" : "bg-white text-gray-700"}`}
                  aria-label="Grid view"
                >
                  <Grid3X3 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setView("list")}
                  className={`px-3 py-2 ${view === "list" ? "bg-gray-900 text-white" : "bg-white text-gray-700"}`}
                  aria-label="List view"
                >
                  <List className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
          </ScrollReveal>

          {error && (
            <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {!error && !loading && products.length === 0 && (
            <div className="mb-6 rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-600">
              {lang === "EN" ? "No products available yet." : "Belum ada produk yang tersedia."}
            </div>
          )}

          <div className={`grid items-stretch gap-5 ${gridColsClass}`}>
            {products.map((p, idx) => (
              <ScrollReveal key={p.id} staggerIndex={Math.min(idx, 9)} className="h-full">
              <ProductCard
                product={p}
                lang={lang}
                viewMode={view}
                categoryLabel={
                  p.category?.trim()
                    ? categoryLabelMap.get(p.category.trim()) ?? p.category.trim()
                    : undefined
                }
                onAddToCart={(selected) => {
                  const nextPrice = Math.max(0, Number(selected?.price ?? p.display_price ?? p.price) || 0)
                  void addToCart({
                    id: buildCartItemId(p.id, selected?.variant_id),
                    product_id: p.id,
                    variant_id: selected?.variant_id,
                    name: p.name_id || p.name_en || "Produk",
                    brand: p.brand,
                    sku: p.sku,
                    price: nextPrice,
                    compare_price: Number(p.compare_price) || 0,
                    image: selected?.image ?? p.image?.[0],
                    image_collection: selected?.image_collection ?? "products",
                    image_record_id: selected?.image_record_id ?? p.id,
                    weight: Number(p.weight) || 0,
                    quantity: 1,
                    selected: true,
                  })
                }}
              />
              </ScrollReveal>
            ))}
          </div>

          <ScrollReveal delayMs={100}>
          {totalPages > 1 && (
            <div className="mt-10 flex items-center justify-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-10 w-10 rounded-xl border border-gray-200 bg-white text-sm disabled:opacity-50"
                aria-label="Prev"
              >
                ‹
              </button>

              {Array.from({ length: totalPages }).slice(0, 7).map((_, idx) => {
                const p = idx + 1
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPage(p)}
                    className={`h-10 w-10 rounded-xl border text-sm ${
                      page === p
                        ? "border-gray-900 bg-gray-900 text-white"
                        : "border-gray-200 bg-white text-gray-700 hover:border-gray-400"
                    }`}
                  >
                    {p}
                  </button>
                )
              })}

              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="h-10 w-10 rounded-xl border border-gray-200 bg-white text-sm disabled:opacity-50"
                aria-label="Next"
              >
                ›
              </button>
            </div>
          )}
          </ScrollReveal>
        </section>
      </div>
    </div>
  )
}

export default function ProductsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <p>Memuat...</p>
        </div>
      }
    >
      <ProductsPageContent />
    </Suspense>
  )
}
