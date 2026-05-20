import { NextRequest, NextResponse } from "next/server"
import PocketBase from "pocketbase"
import { ensureReviewsCollection } from "@/lib/pocketbaseEnsureCollections"
import { parseOrderItems, resolveReviewTargetFromItem } from "@/lib/orderReviewTarget"
import { syncProductRatingCache } from "@/lib/reviewProductRating"
import { createServerPocketBase, ensurePocketBaseAdmin, PB_URL_SERVER } from "@/lib/pocketbaseServer"

export const runtime = "nodejs"

type ReviewBody = {
  rating?: number
  comment?: string
  product_id?: string
  variant_id?: string
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const authHeader = req.headers.get("authorization") || ""
    const token = authHeader.replace(/^Bearer\s+/i, "").trim()
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const userPb = new PocketBase(PB_URL_SERVER)
    userPb.authStore.save(token, null)
    try {
      await userPb.collection("users").authRefresh()
    } catch {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const userId = String(userPb.authStore.record?.id || "").trim()
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const orderId = String((await params).id || "").trim()
    if (!orderId) {
      return NextResponse.json({ error: "Order id tidak valid" }, { status: 400 })
    }

    const body = (await req.json()) as ReviewBody
    const rating = Math.round(Number(body.rating) || 0)
    const comment = String(body.comment || "").trim()
    if (rating < 1 || rating > 5) {
      return NextResponse.json({ error: "Rating wajib 1–5 bintang" }, { status: 400 })
    }

    const order = await userPb.collection("orders").getOne<{ id: string; user_id?: string; items?: unknown }>(
      orderId,
    )

    if (String(order.user_id || "").trim() !== userId) {
      return NextResponse.json({ error: "Akses ditolak" }, { status: 403 })
    }

    const existing = await userPb.collection("reviews").getList(1, 1, {
      filter: `order_id = "${orderId}" && user_id = "${userId}"`,
      fields: "id",
    })
    if ((existing.totalItems || 0) > 0) {
      return NextResponse.json({ error: "Ulasan untuk pesanan ini sudah ada" }, { status: 400 })
    }

    let productId = String(body.product_id || "").trim()
    let variantId = String(body.variant_id || "").trim()
    if (!productId) {
      const first = parseOrderItems(order.items)[0]
      const resolved = resolveReviewTargetFromItem(first)
      productId = resolved.productId
      variantId = variantId || resolved.variantId
    }

    if (!productId && variantId) {
      try {
        const variant = await userPb.collection("product_variants").getOne<{ product_id?: string }>(variantId)
        productId = String(variant.product_id || "").trim()
      } catch {
        /* ignore */
      }
    }

    if (!productId) {
      return NextResponse.json({ error: "Produk untuk ulasan tidak ditemukan pada pesanan ini" }, { status: 400 })
    }

    try {
      await userPb.collection("products").getOne(productId, { fields: "id" })
    } catch {
      return NextResponse.json({ error: "Produk tidak ditemukan" }, { status: 400 })
    }

    const authRecord = (userPb.authStore.record || {}) as Record<string, unknown>
    const rawEmail = String(authRecord.email || "")
    const fallbackName = rawEmail.includes("@") ? rawEmail.split("@")[0] : "User"
    const userName =
      String(authRecord.name || authRecord.username || fallbackName || "User").trim() || "User"
    const userAvatar = String(authRecord.avatar || authRecord.photo || authRecord.image || "").trim()

    const adminPb = createServerPocketBase()
    if (!(await ensurePocketBaseAdmin(adminPb))) {
      return NextResponse.json(
        { error: "Server belum dikonfigurasi (POCKETBASE_ADMIN_EMAIL/PASSWORD)" },
        { status: 500 },
      )
    }
    await ensureReviewsCollection(adminPb)

    const payload = {
      order_id: orderId,
      user_id: userId,
      product_id: productId,
      variant_id: variantId,
      rating,
      comment,
      is_visible: false,
      user_name: userName,
      user_avatar: userAvatar,
    }

    try {
      await userPb.collection("reviews").create(payload)
    } catch {
      await userPb.collection("reviews").create({
        order_id: orderId,
        user_id: userId,
        product_id: productId,
        variant_id: variantId,
        rating,
        comment,
        is_visible: false,
      })
    }

    try {
      await syncProductRatingCache(adminPb, productId)
    } catch (e) {
      console.error("SYNC RATING CACHE:", e)
    }

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error("ORDER REVIEW API:", err)
    return NextResponse.json({ error: "Gagal menyimpan ulasan" }, { status: 500 })
  }
}
