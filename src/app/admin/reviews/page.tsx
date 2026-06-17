"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { Eye, EyeOff, ExternalLink, Loader2, Star } from "lucide-react"
import { adminApiHeaders, adminFetch } from "@/lib/adminFetch"
import { pb } from "@/lib/pocketbase"
import { isHeroCollectionMissingError } from "@/lib/heroSlides"
import { productUrl } from "@/lib/productSlug"
import type { EnrichedReview, ReviewRow } from "@/lib/adminReviewEnrichment"

type UserRecord = {
  id: string
  name?: string
  username?: string
  email?: string
  avatar?: string
  photo?: string
  image?: string
}

type OrderRecord = {
  id: string
  items?: unknown
}

type OrderItem = {
  id?: string
  product_id?: string
  variant_id?: string
}

const parseOrderItems = (raw: unknown): OrderItem[] => {
  if (!raw) return []
  if (Array.isArray(raw)) return raw as OrderItem[]
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw) as unknown
      return Array.isArray(parsed) ? (parsed as OrderItem[]) : []
    } catch {
      return []
    }
  }
  return []
}

const isInvalidProductId = (value?: string) => {
  const v = (value || "").trim().toLowerCase()
  return !v || v === "n/a" || v === "-"
}

const resolveTargetsFromItem = (item?: OrderItem) => {
  if (!item) return { productId: "", variantId: "" }
  const rawId = (item.id || "").trim()
  const [idProduct, idVariant] = rawId.includes("::") ? rawId.split("::") : [rawId, ""]
  const productId = (item.product_id || idProduct || "").trim()
  const variantId = (item.variant_id || idVariant || "").trim()
  return { productId, variantId }
}

function formatReviewDate(iso: string) {
  try {
    return new Date(iso).toLocaleString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
  } catch {
    return iso
  }
}

function StarRow({ rating }: { rating: number }) {
  const r = Math.max(0, Math.min(5, Math.round(rating)))
  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          key={i}
          className={`h-4 w-4 ${i < r ? "fill-amber-400 text-amber-400" : "text-slate-200"}`}
        />
      ))}
      <span className="ml-1.5 text-sm font-semibold text-slate-800">{rating}/5</span>
    </div>
  )
}

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState<EnrichedReview[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [ensuring, setEnsuring] = useState(false)

  const ensureCollections = async () => {
    setEnsuring(true)
    try {
      const res = await fetch("/api/admin/pocketbase/ensure-collections", {
        method: "POST",
        headers: adminApiHeaders(),
      })
      const data = (await res.json()) as {
        ok?: boolean
        error?: string
        reviews?: { ok: boolean; error?: string }
      }
      if (!res.ok || !data.ok) {
        setError(
          data.error ||
            data.reviews?.error ||
            "Gagal menyiapkan koleksi reviews. Pastikan POCKETBASE_ADMIN_EMAIL/PASSWORD di .env.",
        )
        return false
      }
      setError("")
      return true
    } catch (e) {
      console.error(e)
      setError("Tidak dapat menghubungi API admin.")
      return false
    } finally {
      setEnsuring(false)
    }
  }

  const normalizeBrokenReviewTargets = async (rows: ReviewRow[]) => {
    const orderCache = new Map<string, OrderRecord | null>()
    const userCache = new Map<string, UserRecord | null>()

    for (const row of rows) {
      const needsProductFix = isInvalidProductId(row.product_id)
      const missingProfile = !String(row.user_name || "").trim() || !String(row.user_avatar || "").trim()

      let productId = (row.product_id || "").trim()
      let variantId = (row.variant_id || "").trim()
      if (needsProductFix) {
        const orderId = (row.order_id || "").trim()
        if (!orderId) continue

        let order = orderCache.get(orderId)
        if (order === undefined) {
          order = await pb.collection("orders").getOne<OrderRecord>(orderId).catch(() => null)
          orderCache.set(orderId, order)
        }
        if (!order) continue

        const firstItem = parseOrderItems(order.items)[0]
        const resolved = resolveTargetsFromItem(firstItem)
        productId = resolved.productId
        variantId = resolved.variantId
      }

      let userName = String(row.user_name || "").trim()
      let userAvatar = String(row.user_avatar || "").trim()
      if (missingProfile && row.user_id) {
        let userRow = userCache.get(row.user_id)
        if (userRow === undefined) {
          userRow = await pb.collection("users").getOne<UserRecord>(row.user_id).catch(() => null)
          userCache.set(row.user_id, userRow)
        }
        if (userRow) {
          const rawEmail = String(userRow.email || "")
          const fallbackName = rawEmail.includes("@") ? rawEmail.split("@")[0] : "User"
          userName = String(userRow.name || userRow.username || fallbackName || "User").trim() || "User"
          userAvatar = String(userRow.avatar || userRow.photo || userRow.image || "").trim()
        }
      }

      if (needsProductFix && !productId) continue

      await pb.collection("reviews").update(row.id, {
        ...(needsProductFix ? { product_id: productId, variant_id: variantId || "" } : {}),
        ...(missingProfile ? { user_name: userName || "User", user_avatar: userAvatar } : {}),
      })
    }
  }

  const loadReviews = async () => {
    setLoading(true)
    setError("")
    try {
      const initialRows = await pb.collection("reviews").getFullList<ReviewRow>({
        sort: "-created",
      })
      await normalizeBrokenReviewTargets(initialRows || [])

      const res = await adminFetch("/api/admin/reviews/data")
      const data = (await res.json()) as { reviews?: EnrichedReview[]; error?: string }
      if (!res.ok) {
        throw new Error(data.error || "Gagal memuat data ulasan")
      }
      setReviews(data.reviews || [])
    } catch (e) {
      console.error("LOAD REVIEWS:", e)
      if (isHeroCollectionMissingError(e)) {
        setError(
          'Koleksi "reviews" belum ada di PocketBase. Klik tombol di bawah untuk membuat otomatis (butuh POCKETBASE_ADMIN_EMAIL/PASSWORD di .env).',
        )
      } else {
        setError(e instanceof Error ? e.message : "Gagal memuat ulasan.")
      }
      setReviews([])
    } finally {
      setLoading(false)
    }
  }

  const recomputeProductRatingCache = async (productId: string) => {
    const visible = await pb.collection("reviews").getFullList<ReviewRow>({
      filter: `product_id = "${productId}" && is_visible = true`,
      fields: "id,rating",
    })
    const count = visible.length
    const sum = visible.reduce((acc, item) => acc + (Number(item.rating) || 0), 0)
    const avg = count > 0 ? Number((sum / count).toFixed(2)) : 0
    await pb.collection("products").update(productId, {
      rating_avg: avg,
      rating_count: count,
    })
  }

  const toggleVisibility = async (review: EnrichedReview) => {
    const nextVisible = !review.is_visible
    await pb.collection("reviews").update(review.id, {
      is_visible: nextVisible,
    })
    const pid = review.productIdResolved || review.product_id
    if (pid) {
      await recomputeProductRatingCache(pid)
    }
    await loadReviews()
  }

  useEffect(() => {
    void (async () => {
      const ok = await ensureCollections()
      if (ok) await loadReviews()
      else setLoading(false)
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const stats = useMemo(() => {
    const visible = reviews.filter((r) => r.is_visible).length
    return { total: reviews.length, visible, hidden: reviews.length - visible }
  }, [reviews])

  if (loading || ensuring) {
    return (
      <div className="flex items-center gap-2 p-6 text-sm text-slate-600">
        <Loader2 className="h-4 w-4 animate-spin" />
        {ensuring ? "Menyiapkan koleksi PocketBase…" : "Memuat ulasan…"}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500">Laporan</p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">Moderasi Ulasan</h1>
          <p className="mt-1 text-sm text-slate-500">
            {stats.total} ulasan · {stats.visible} tampil · {stats.hidden} disembunyikan
          </p>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <p>{error}</p>
          <button
            type="button"
            onClick={() => {
              void ensureCollections().then((ok) => {
                if (ok) void loadReviews()
              })
            }}
            className="mt-2 rounded-lg bg-amber-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-950"
          >
            Siapkan koleksi otomatis
          </button>
        </div>
      ) : null}

      {reviews.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-12 text-center text-sm text-slate-500">
          Belum ada ulasan.
        </div>
      ) : (
        <div className="space-y-4">
          {reviews.map((review) => {
            const productId = review.productIdResolved || review.product_id || ""
            const rating = Number(review.rating) || 0
            const storeHref = productId
              ? productUrl({ id: productId, name_id: review.productTitle })
              : "#"

            return (
              <article
                key={review.id}
                className={`overflow-hidden rounded-2xl border bg-white shadow-sm ${
                  review.is_visible ? "border-slate-200" : "border-amber-200 ring-1 ring-amber-100"
                }`}
              >
                <div className="flex flex-col gap-4 p-4 sm:flex-row sm:p-5">
                  {productId ? (
                    <Link
                      href={storeHref}
                      target="_blank"
                      rel="noreferrer"
                      className="group flex shrink-0 gap-3 sm:w-72"
                    >
                      <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                        {review.productImageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={review.productImageUrl}
                            alt=""
                            className="h-full w-full object-cover transition group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[10px] text-slate-400">
                            No img
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-sm font-semibold text-slate-900 group-hover:text-orange-700">
                          {review.productTitle}
                        </p>
                        {review.productBrand ? (
                          <p className="mt-0.5 text-xs font-medium uppercase tracking-wide text-slate-400">
                            {review.productBrand}
                          </p>
                        ) : null}
                        {review.productSku ? (
                          <p className="mt-1 text-[11px] text-slate-500">SKU: {review.productSku}</p>
                        ) : null}
                        {review.variantLabel ? (
                          <p className="mt-1 inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                            {review.variantLabel}
                          </p>
                        ) : null}
                        {review.productPrice > 0 ? (
                          <p className="mt-1 text-xs font-semibold text-slate-700">
                            Rp {review.productPrice.toLocaleString("id-ID")}
                          </p>
                        ) : null}
                        {!review.productFound ? (
                          <p className="mt-1 text-[11px] text-amber-700">Data produk perlu diperbarui di admin</p>
                        ) : null}
                      </div>
                    </Link>
                  ) : (
                    <div className="flex shrink-0 gap-3 sm:w-72">
                      <div className="flex h-20 w-20 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-[10px] text-slate-400">
                        ?
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-700">{review.productTitle}</p>
                        <p className="mt-1 text-xs text-amber-700">Produk tidak terhubung</p>
                      </div>
                    </div>
                  )}

                  <div className="min-w-0 flex-1 border-t border-slate-100 pt-4 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{review.user_name || "Pelanggan"}</p>
                        <p className="text-xs text-slate-500">{formatReviewDate(review.created)}</p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
                          review.is_visible
                            ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                            : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
                        }`}
                      >
                        {review.is_visible ? (
                          <>
                            <Eye className="h-3.5 w-3.5" /> Tampil
                          </>
                        ) : (
                          <>
                            <EyeOff className="h-3.5 w-3.5" /> Disembunyikan
                          </>
                        )}
                      </span>
                    </div>

                    <div className="mt-3">
                      <StarRow rating={rating} />
                    </div>

                    <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                      {review.comment?.trim() || "—"}
                    </p>

                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void toggleVisibility(review)}
                        className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                          review.is_visible
                            ? "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                            : "bg-emerald-600 text-white hover:bg-emerald-700"
                        }`}
                      >
                        {review.is_visible ? "Sembunyikan" : "Setujui & tampilkan"}
                      </button>
                      {productId ? (
                        <>
                          <Link
                            href={`/admin/products/${productId}/edit`}
                            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Edit produk
                          </Link>
                          <Link
                            href={storeHref}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Lihat di toko
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                        </>
                      ) : null}
                    </div>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
