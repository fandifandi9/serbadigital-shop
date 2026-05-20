"use client"

import { useEffect, useState } from "react"
import { pb } from "@/lib/pocketbase"
import { pbFile } from "@/lib/pbImage"
import {
  adminProductAvailability,
  availabilityBadgeClass,
  availabilityLabel,
  isListingPreorder,
} from "@/lib/productAvailability"
import { normalizeListingStatus } from "@/lib/productSpecs"
import Link from "next/link"
import { ChevronRight, Loader2, PencilLine, Plus, Search, SlidersHorizontal, Trash2 } from "lucide-react"

export default function AdminProducts() {
  const [products, setProducts] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [activeTab, setActiveTab] = useState<"all" | "active" | "inactive" | "preorder">("all")
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [togglingId, setTogglingId] = useState<string | null>(null)

  const fetchProducts = async () => {
    try {
      setLoading(true)
      const res = await pb.collection("products").getFullList<any>({
        sort: "-created",
      })
      const variants = await pb.collection("product_variants").getFullList<{ product_id?: string; stock?: number; price_varian?: number }>({
        filter: "is_active = true",
      })
      const stockByProduct = (variants || []).reduce<Record<string, number>>((acc, item) => {
        const key = (item.product_id || "").trim()
        if (!key) return acc
        acc[key] = (acc[key] || 0) + Math.max(0, Number(item.stock) || 0)
        return acc
      }, {})
      const minPriceByProduct = (variants || []).reduce<Record<string, number>>((acc, item) => {
        const key = (item.product_id || "").trim()
        const price = Math.max(0, Number(item.price_varian) || 0)
        if (!key || price <= 0) return acc
        if (!acc[key] || price < acc[key]) acc[key] = price
        return acc
      }, {})
      const variantCountByProduct = (variants || []).reduce<Record<string, number>>((acc, item) => {
        const key = (item.product_id || "").trim()
        if (!key) return acc
        acc[key] = (acc[key] || 0) + 1
        return acc
      }, {})
      setProducts(
        (res || []).map((item) => ({
          ...item,
          total_stock: stockByProduct[item.id] ?? Math.max(0, Number(item.stock) || 0),
          display_price: minPriceByProduct[item.id] || Math.max(0, Number(item.price) || 0),
          has_variant_summary: (variantCountByProduct[item.id] || 0) > 0,
          variant_count: variantCountByProduct[item.id] || 0,
        }))
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchProducts()
  }, [])

  const handleDelete = async (id: string) => {
    if (!confirm("Hapus produk ini?")) return
    try {
      setDeletingId(id)
      await pb.collection("products").delete(id)
      await fetchProducts()
    } catch (err) {
      console.error("DELETE PRODUCT ERROR:", err)
      alert("Gagal menghapus produk")
    } finally {
      setDeletingId(null)
    }
  }

  const toggleStatus = async (item: any) => {
    if (togglingId) return
    try {
      setTogglingId(item.id)
      await pb.collection("products").update(item.id, {
        is_active: !item.is_active,
      })
      setProducts((prev) =>
        prev.map((product) =>
          product.id === item.id
            ? {
                ...product,
                is_active: !item.is_active,
              }
            : product
        )
      )
    } catch (err) {
      console.error("TOGGLE PRODUCT STATUS ERROR:", err)
      alert("Gagal mengubah status produk")
    } finally {
      setTogglingId(null)
    }
  }

  const filteredProducts = products
    .filter((item) => {
      if (activeTab === "active") return Boolean(item.is_active)
      if (activeTab === "inactive") return !item.is_active
      if (activeTab === "preorder") return isListingPreorder(item.listing_status)
      return true
    })
    .filter((item) => {
      const keyword = search.trim().toLowerCase()
      if (!keyword) return true
      const source = `${item.name_id || ""} ${item.name_en || ""} ${item.sku || ""}`.toLowerCase()
      return source.includes(keyword)
    })

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500">Produk</p>
            <h1 className="mt-1 text-2xl font-semibold text-slate-900">Daftar Produk</h1>
            <p className="mt-1 text-sm text-slate-500">Kelola produk, stok, dan status publikasi dari satu halaman.</p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50">
              <SlidersHorizontal size={16} />
              Atur Sekaligus
            </button>
            <Link
              href="/admin/products/create"
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              <Plus size={16} />
              Tambah Produk
            </Link>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {[
            { key: "all", label: "Semua", total: products.length },
            {
              key: "active",
              label: "Aktif",
              total: products.filter((item) => Boolean(item.is_active)).length,
            },
            {
              key: "inactive",
              label: "Nonaktif",
              total: products.filter((item) => !item.is_active).length,
            },
            {
              key: "preorder",
              label: "Preorder (PO)",
              total: products.filter((item) => isListingPreorder(item.listing_status)).length,
            },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as "all" | "active" | "inactive" | "preorder")}
              className={`rounded-xl px-4 py-2 text-sm transition ${
                activeTab === tab.key
                  ? "bg-slate-900 text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {tab.label} ({tab.total})
            </button>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <div className="relative min-w-[240px] flex-1">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              placeholder="Cari nama produk atau SKU"
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-slate-400"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500 shadow-sm">
          Memuat data produk...
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="hidden grid-cols-[2fr_1fr_0.7fr_1fr] border-b border-slate-200 bg-slate-50 px-6 py-3 text-sm font-medium text-slate-500 lg:grid">
            <div>Informasi Produk</div>
            <div>Harga</div>
            <div>Ketersediaan</div>
            <div>Status</div>
          </div>

          {filteredProducts.map((item) => {
            const hasDiscount =
              item.compare_price && item.compare_price > item.price

            const discount = hasDiscount
              ? Math.round(
                  ((item.compare_price - item.price) /
                    item.compare_price) *
                    100
                )
              : 0

            const imageUrl =
              item.image && item.image.length > 0
                ? pbFile("products", item.id, item.image[0])
                : null

            return (
              <div
                key={item.id}
                className="grid gap-4 border-b border-slate-100 px-4 py-4 transition hover:bg-slate-50 lg:grid-cols-[2fr_1fr_0.7fr_1fr] lg:items-center lg:px-6"
              >
                <div className="flex gap-4 items-center">
                  <input type="checkbox" className="w-4 h-4" />

                  <div className="h-16 w-16 overflow-hidden rounded-xl bg-slate-100">
                    {imageUrl ? (
                      <img
                        src={imageUrl}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-slate-400">
                        No Image
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-slate-800">{item.name_id || item.name_en}</p>
                      {isListingPreorder(item.listing_status) ? (
                        <span className="inline-flex rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900 ring-1 ring-amber-200">
                          PO
                        </span>
                      ) : normalizeListingStatus(item.listing_status) === "active" ? (
                        <span className="inline-flex rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800 ring-1 ring-emerald-100">
                          Stok
                        </span>
                      ) : null}
                    </div>

                    {!item.has_variant_summary && (
                      <p className="text-xs text-slate-400">SKU: {item.sku || "-"}</p>
                    )}
                    {item.has_variant_summary && (
                      <button className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900">
                        Ringkasan varian ({item.variant_count})
                        <ChevronRight size={14} />
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <p className="text-base font-semibold text-slate-900">
                    Rp {(item.display_price || 0).toLocaleString("id-ID")}
                  </p>

                  {hasDiscount && (
                    <div className="mt-1 flex items-center gap-2 text-xs">
                      <span className="text-slate-400 line-through">
                        Rp {(item.compare_price || 0).toLocaleString("id-ID")}
                      </span>
                      <span className="font-semibold text-rose-600">
                        {discount}%
                      </span>
                    </div>
                  )}
                </div>

                <div>
                  {(() => {
                    const av = adminProductAvailability(item.listing_status, Number(item.total_stock) || 0)
                    const eta = String(item.preorder_eta_id || item.preorder_eta_en || "").trim()
                    return (
                      <div className="space-y-1">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${availabilityBadgeClass(av)}`}
                        >
                          {availabilityLabel(av, "ID")}
                        </span>
                        {av === "preorder" && eta ? (
                          <p className="max-w-[160px] text-[11px] leading-snug text-amber-800">{eta}</p>
                        ) : null}
                        {av === "preorder" ? (
                          <p className="text-[10px] text-slate-400">
                            Stok internal: {Number(item.total_stock) || 0}
                          </p>
                        ) : null}
                      </div>
                    )
                  })()}
                </div>

                <div className="flex flex-wrap items-center gap-2 lg:gap-3">
                  <div
                    onClick={() => toggleStatus(item)}
                    className={`flex h-5 w-10 items-center rounded-full ${
                      item.is_active ? "bg-emerald-500" : "bg-slate-300"
                    } ${togglingId === item.id ? "cursor-not-allowed opacity-70" : "cursor-pointer"}`}
                    role="switch"
                    aria-checked={Boolean(item.is_active)}
                    aria-label={`Status produk ${item.name_id || item.name_en || item.id}`}
                  >
                    <div
                      className={`h-4 w-4 rounded-full bg-white shadow transition ${
                        item.is_active ? "translate-x-5" : "translate-x-1"
                      }`}
                    />
                  </div>
                  <span
                    className={`rounded-md px-2 py-1 text-xs font-medium ${
                      item.is_active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {item.is_active ? "Aktif" : "Nonaktif"}
                  </span>
                  {togglingId === item.id && <Loader2 size={14} className="animate-spin text-slate-500" />}

                  <Link
                    href={`/admin/products/${item.id}/edit`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
                  >
                    <PencilLine size={14} />
                    Edit
                  </Link>
                  <button
                    onClick={() => handleDelete(item.id)}
                    disabled={deletingId === item.id}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-1.5 text-sm text-rose-600 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {deletingId === item.id ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                    Hapus
                  </button>

                </div>
              </div>
            )
          })}

          {filteredProducts.length === 0 && (
            <div className="px-6 py-10 text-center text-sm text-slate-500">
              Produk tidak ditemukan untuk filter saat ini.
            </div>
          )}
        </div>
      )}
    </div>
  )
}