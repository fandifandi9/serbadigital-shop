"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import {
  CATEGORIES_COLLECTION,
  CategoryRecord,
  categoryLangLabel,
  categoryProductKey,
  countActiveProductsForCategory,
  fetchActiveCategoriesSorted,
} from "@/lib/categories"
import { pbFile } from "@/lib/pbImage"
import { useApp } from "@/context/AppContext"

export default function Categories() {
  const { lang } = useApp()
  const [items, setItems] = useState<CategoryRecord[]>([])
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const list = await fetchActiveCategoriesSorted()
        if (cancelled) return
        setItems(list)
        const tally: Record<string, number> = {}
        await Promise.all(
          list.map(async (c) => {
            const key = categoryProductKey(c)
            tally[key] = await countActiveProductsForCategory(key)
          })
        )
        if (!cancelled) setCounts(tally)
      } catch {
        if (!cancelled) {
          setItems([])
          setCounts({})
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const headline = lang === "EN" ? "Explore Categories" : "Jelajahi Kategori"

  const { featured, sidebar } = useMemo(() => {
    const slice = items.slice(0, 8)
    return {
      featured: slice[0],
      sidebar: slice.slice(1, 5),
    }
  }, [items])

  const chips = useMemo(() => items.slice(0, 8), [items])

  const pillAll = lang === "EN" ? "All" : "Semua"

  if (loading && items.length === 0) {
    return (
      <section id="katalog" className="bg-gray-50 py-20">
        <div className="mx-auto max-w-7xl px-6">
          <p className="text-center text-gray-400">{lang === "EN" ? "Loading categories..." : "Memuat kategori..."}</p>
        </div>
      </section>
    )
  }

  if (!loading && items.length === 0) {
    return (
      <section id="katalog" className="bg-gray-50 py-16">
        <div className="mx-auto max-w-7xl px-6 text-center">
          <p className="text-sm text-gray-400 uppercase tracking-wide">{headline}</p>
          <h2 className="mt-2 text-2xl font-bold text-gray-800">
            {lang === "EN" ? "Categories coming soon" : "Kategori belum diatur"}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-gray-500">
            {lang === "EN"
              ? "Admin can add categories from the dashboard; they appear here automatically."
              : "Tambahkan kategori di Admin → Kategori; tampilan beranda akan terisi otomatis."}
          </p>
          <Link
            href="/products"
            className="mt-6 inline-flex rounded-full border border-gray-300 bg-white px-5 py-2 text-sm text-gray-700 hover:bg-gray-50"
          >
            {lang === "EN" ? "Browse all products" : "Lihat semua produk"}
          </Link>
        </div>
      </section>
    )
  }

  const imgSrc = (c: CategoryRecord) =>
    c.image ? pbFile(CATEGORIES_COLLECTION, c.id, c.image) : ""

  const countLabel = (c: CategoryRecord) => {
    const key = categoryProductKey(c)
    const n = counts[key]
    const num = typeof n === "number" ? n.toLocaleString("id-ID") : "–"
    return `${num}${lang === "EN" ? " products" : " produk"}`
  }

  return (
    <section id="katalog" className="bg-gray-50 py-20">
      <div className="mx-auto max-w-7xl px-6">
        <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm uppercase tracking-wide text-gray-400">{headline}</p>
            <h2 className="text-3xl font-bold">
              {lang === "EN" ? "Find Your Favorite Products" : "Temukan Produk Favorit Anda"}
            </h2>
          </div>

          <div className="flex flex-wrap gap-2 text-sm">
            <Link
              href="/products"
              className="rounded-full bg-white px-4 py-1 shadow hover:bg-gray-100"
            >
              {pillAll}
            </Link>
            {chips.map((c) => (
              <Link
                key={c.id}
                href={`/products?category=${encodeURIComponent(categoryProductKey(c))}`}
                className="rounded-full bg-gray-100 px-4 py-1 hover:bg-gray-200"
              >
                {categoryLangLabel(c, lang)}
              </Link>
            ))}
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {featured && (
            <Link
              href={`/products?category=${encodeURIComponent(categoryProductKey(featured))}`}
              className="group relative col-span-full cursor-pointer overflow-hidden rounded-2xl md:col-span-2"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={
                  imgSrc(featured) ||
                  "https://images.unsplash.com/photo-1520975916090-3105956dac38?w=1200&q=80"
                }
                alt={categoryLangLabel(featured, lang)}
                loading="lazy"
                decoding="async"
                className="h-[420px] w-full object-cover transition duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 flex flex-col justify-end bg-black/30 p-6 text-white">
                <p className="text-sm">{countLabel(featured)}</p>
                <h3 className="mb-2 mt-1 text-2xl font-bold">{categoryLangLabel(featured, lang)}</h3>
                <span className="inline-flex w-fit rounded-full bg-white px-4 py-2 text-sm font-medium text-black transition group-hover:scale-105">
                  {lang === "EN" ? "Explore →" : "Lihat →"}
                </span>
              </div>
            </Link>
          )}

          <div className="grid gap-6 md:grid-cols-1">
            {sidebar.map((cat) => (
              <Link
                key={cat.id}
                href={`/products?category=${encodeURIComponent(categoryProductKey(cat))}`}
                className="group relative overflow-hidden rounded-2xl"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={
                    imgSrc(cat) ||
                    `https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=800&q=80&sig=${cat.id.slice(-4)}`
                  }
                  alt={categoryLangLabel(cat, lang)}
                  loading="lazy"
                  decoding="async"
                  className="h-[200px] w-full object-cover transition duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 flex flex-col justify-end bg-black/30 p-4 text-white">
                  <p className="text-xs">{countLabel(cat)}</p>
                  <h3 className="font-semibold">{categoryLangLabel(cat, lang)}</h3>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
