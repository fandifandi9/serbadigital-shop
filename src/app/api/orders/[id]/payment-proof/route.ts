import { NextRequest, NextResponse } from "next/server"
import PocketBase from "pocketbase"
import { tryRecordAffiliateCommissionsForOrder } from "@/lib/affiliateCommissions"
import { ADMIN_ACTIVITY_COLLECTION } from "@/lib/adminActivity"

const PB_URL = process.env.NEXT_PUBLIC_POCKETBASE_URL || "http://127.0.0.1:8090"
const PB_ADMIN_EMAIL = process.env.POCKETBASE_ADMIN_EMAIL || ""
const PB_ADMIN_PASSWORD = process.env.POCKETBASE_ADMIN_PASSWORD || ""
const MAX_PROOF_SIZE_BYTES = 5 * 1024 * 1024
const ALLOWED_PROOF_TYPES = new Set(["image/jpeg", "image/png", "image/webp"])

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const authHeader = req.headers.get("authorization") || ""
    if (!authHeader.trim()) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const userPb = new PocketBase(PB_URL)
    userPb.authStore.save(authHeader.replace(/^Bearer\s+/i, "").trim())
    try {
      await userPb.collection("users").authRefresh()
    } catch {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const userId = String(userPb.authStore.model?.id || "").trim()
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const resolvedParams = await params
    const orderId = String(resolvedParams.id || "").trim()
    if (!orderId) {
      return NextResponse.json({ error: "Order id tidak valid" }, { status: 400 })
    }

    const order = await userPb.collection("orders").getOne<{
      id: string
      user_id?: string
      payment_method?: string
      status?: string
      payment_status?: string
    }>(orderId)

    if (String(order.user_id || "").trim() !== userId) {
      return NextResponse.json({ error: "Akses ditolak" }, { status: 403 })
    }

    if (String(order.payment_method || "").toLowerCase() !== "manual") {
      return NextResponse.json({ error: "Upload bukti hanya untuk metode transfer manual" }, { status: 400 })
    }

    if (String(order.status || "").toLowerCase() === "completed") {
      return NextResponse.json({ error: "Pesanan sudah selesai" }, { status: 400 })
    }

    const form = await req.formData()
    const file = form.get("payment_proof")
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "File bukti pembayaran wajib diupload" }, { status: 400 })
    }
    const fileType = String(file.type || "").toLowerCase()
    if (!ALLOWED_PROOF_TYPES.has(fileType)) {
      return NextResponse.json(
        { error: "Format file tidak didukung. Gunakan JPG, PNG, atau WEBP." },
        { status: 400 },
      )
    }
    if (file.size <= 0 || file.size > MAX_PROOF_SIZE_BYTES) {
      return NextResponse.json(
        { error: "Ukuran file tidak valid. Maksimal 5MB." },
        { status: 400 },
      )
    }

    if (!PB_ADMIN_EMAIL || !PB_ADMIN_PASSWORD) {
      return NextResponse.json({ error: "Konfigurasi admin PocketBase belum diisi" }, { status: 500 })
    }

    const adminPb = new PocketBase(PB_URL)
    await adminPb.collection("_superusers").authWithPassword(PB_ADMIN_EMAIL, PB_ADMIN_PASSWORD)

    const payload = new FormData()
    payload.append("payment_proof", file)
    payload.append("payment_status", "paid")
    payload.append("payment_verified", "false")

    const updated = await adminPb.collection("orders").update(orderId, payload)
    await tryRecordAffiliateCommissionsForOrder(adminPb, orderId, "payment-proof")
    try {
      await adminPb.collection(ADMIN_ACTIVITY_COLLECTION).create({
        type: "payment_proof",
        title: "Bukti pembayaran diupload",
        message: `Customer mengunggah bukti untuk pesanan ${orderId}.`,
        link: "/admin/orders",
        ref_id: orderId,
        is_read: false,
      })
    } catch {
      /* koleksi belum ada */
    }
    return NextResponse.json({
      ok: true,
      id: updated.id,
      payment_status: updated.payment_status,
      payment_proof: updated.payment_proof,
      payment_verified: updated.payment_verified,
    })
  } catch (err) {
    console.error("UPLOAD PAYMENT PROOF ERROR:", err)
    return NextResponse.json({ error: "Gagal upload bukti pembayaran" }, { status: 500 })
  }
}

