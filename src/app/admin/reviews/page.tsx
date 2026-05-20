"use client"

import { useEffect, useState } from "react"
import { Loader2 } from "lucide-react"
import { adminApiHeaders } from "@/lib/adminFetch"
import { pb } from "@/lib/pocketbase"
import { isHeroCollectionMissingError } from "@/lib/heroSlides"

type ReviewRecord = {
  id: string
  product_id?: string
  variant_id?: string
  order_id?: string
  user_id?: string
  user_name?: string
  user_avatar?: string
  rating?: number
  comment?: string
  is_visible?: boolean
  created: string
}

type ProductRecord = {
  id: string
  name_id?: string
  name_en?: string
}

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

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState<ReviewRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [ensuring, setEnsuring] = useState(false)
  const [productNameById, setProductNameById] = useState<Record<string, string>>({})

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
        adminConfigured?: boolean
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

  const normalizeBrokenReviewTargets = async (rows: ReviewRecord[]) => {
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
      const initialRows = await pb.collection("reviews").getFullList<ReviewRecord>({
        sort: "-created",
      })
      await normalizeBrokenReviewTargets(initialRows || [])

      const rows = await pb.collection("reviews").getFullList<ReviewRecord>({
        sort: "-created",
      })
      setReviews(rows || [])

      const productIds = [...new Set((rows || []).map((item) => item.product_id).filter(Boolean) as string[])]
      if (productIds.length === 0) {
        setProductNameById({})
        return
      }

      const entries = await Promise.all(
        productIds.map(async (productId) => {
          try {
            const product = await pb.collection("products").getOne<ProductRecord>(productId)
            return [productId, product.name_id || product.name_en || productId] as const
          } catch {
            return [productId, productId] as const
          }
        })
      )
      setProductNameById(Object.fromEntries(entries))
    } catch (e) {
      console.error("LOAD REVIEWS:", e)
      if (isHeroCollectionMissingError(e)) {
        setError(
          'Koleksi "reviews" belum ada di PocketBase. Klik tombol di bawah untuk membuat otomatis (butuh POCKETBASE_ADMIN_EMAIL/PASSWORD di .env).',
        )
      } else {
        setError("Gagal memuat ulasan. Periksa API Rules koleksi reviews (admin boleh list/update).")
      }
      setReviews([])
    } finally {
      setLoading(false)
    }
  }

  const recomputeProductRatingCache = async (productId: string) => {
    const visible = await pb.collection("reviews").getFullList<ReviewRecord>({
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

  const toggleVisibility = async (review: ReviewRecord) => {
    const nextVisible = !review.is_visible
    await pb.collection("reviews").update(review.id, {
      is_visible: nextVisible,
    })
    if (review.product_id) {
      await recomputeProductRatingCache(review.product_id)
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

  if (loading || ensuring) {
    return (
      <div className="flex items-center gap-2 p-6 text-sm text-slate-600">
        <Loader2 className="h-4 w-4 animate-spin" />
        {ensuring ? "Menyiapkan koleksi PocketBase…" : "Memuat ulasan…"}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Moderasi Ulasan</h1>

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

      <div className="overflow-hidden rounded-xl border bg-white">
        <table className="w-full text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="p-3 text-left">Produk</th>
              <th className="p-3 text-left">Rating</th>
              <th className="p-3 text-left">Komentar</th>
              <th className="p-3 text-left">Status</th>
              <th className="p-3 text-left">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {reviews.map((review) => (
              <tr key={review.id} className="border-t">
                <td className="p-3">{productNameById[review.product_id || ""] || review.product_id || "-"}</td>
                <td className="p-3">{Number(review.rating) || 0}/5</td>
                <td className="p-3">{review.comment || "-"}</td>
                <td className="p-3">{review.is_visible ? "Visible" : "Hidden"}</td>
                <td className="p-3">
                  <button
                    type="button"
                    onClick={() => void toggleVisibility(review)}
                    className="rounded-lg border px-3 py-1"
                  >
                    {review.is_visible ? "Hide" : "Approve"}
                  </button>
                </td>
              </tr>
            ))}
            {reviews.length === 0 && (
              <tr>
                <td className="p-4 text-gray-500" colSpan={5}>
                  Belum ada ulasan.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
