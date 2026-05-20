import { NextResponse } from "next/server"
import PocketBase from "pocketbase"
import { getAuthenticatedUserId } from "@/lib/apiSecurity"
import { checkRateLimit } from "@/lib/rateLimit"

export const runtime = "nodejs"

const PB_URL = process.env.NEXT_PUBLIC_POCKETBASE_URL || "http://127.0.0.1:8090"
const PB_ADMIN_EMAIL = process.env.POCKETBASE_ADMIN_EMAIL || ""
const PB_ADMIN_PASSWORD = process.env.POCKETBASE_ADMIN_PASSWORD || ""

const pb = new PocketBase(PB_URL)
const CHAT_COLLECTION = "product_discussions"

const ensurePocketBaseAdminAuth = async () => {
  if (!PB_ADMIN_EMAIL || !PB_ADMIN_PASSWORD) return
  if (pb.authStore.isValid) return
  await pb.collection("_superusers").authWithPassword(PB_ADMIN_EMAIL, PB_ADMIN_PASSWORD)
}

export async function POST(req: Request) {
  try {
    const rl = checkRateLimit(req, "api:chat", 20, 60_000)
    if (!rl.ok) {
      return NextResponse.json({ error: "Terlalu banyak pesan. Coba lagi sebentar." }, { status: 429 })
    }

    const body = (await req.json()) as {
      user_id?: string
      user_name?: string
      product_id?: string
      product_name?: string
      product_link?: string
      product_image_url?: string
      product_price?: number
      message?: string
      guest_mode?: "faq" | "lead" | string
      guest_contact_method?: "wa" | "email" | string
      guest_contact_value?: string
      guest_topic?: string
    }

    const message = (body?.message || "").trim()
    if (!message) {
      return NextResponse.json({ error: "Pesan wajib diisi." }, { status: 400 })
    }
    if (message.length > 2000) {
      return NextResponse.json({ error: "Pesan terlalu panjang (maks. 2000 karakter)." }, { status: 400 })
    }

    await ensurePocketBaseAdminAuth()

    const uid = (body.user_id || "").trim()
    const authUserId = await getAuthenticatedUserId(req.headers.get("authorization"))

    if (uid) {
      if (!authUserId) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
      }
      if (authUserId !== uid) {
        return NextResponse.json({ error: "Akses ditolak" }, { status: 403 })
      }
    }

    const isGuestContact = uid.length === 0
    const guestMode = String(body.guest_mode || "").trim().toLowerCase()
    const guestContactMethod = String(body.guest_contact_method || "").trim().toLowerCase()
    const guestContactValue = (body.guest_contact_value || "").trim().slice(0, 160)
    const needsAdminFollowup =
      isGuestContact &&
      guestMode === "lead" &&
      (guestContactMethod === "wa" || guestContactMethod === "email") &&
      guestContactValue.length > 0
    let isNewCustomer = false
    if (!isGuestContact) {
      try {
        const u = await pb.collection("users").getOne<{ created?: string }>(uid, { fields: "created" })
        const createdMs = u?.created ? new Date(u.created).getTime() : NaN
        if (!Number.isNaN(createdMs)) {
          const daysSince = (Date.now() - createdMs) / (1000 * 60 * 60 * 24)
          isNewCustomer = daysSince < 21
        }
      } catch {
        isNewCustomer = false
      }
    }

    const linkLine = body.product_link ? `\nLink produk: ${body.product_link}` : ""
    const base = {
      user_id: uid,
      user_name: (body.user_name || "Guest").trim().slice(0, 80),
      product_id: (body.product_id || "").trim(),
      product_name: (body.product_name || "Diskusi Umum").trim().slice(0, 120),
      product_image_url: (body.product_image_url || "").trim(),
      product_price: typeof body.product_price === "number" && !Number.isNaN(body.product_price) ? body.product_price : undefined,
      message: `${message}${linkLine}`.slice(0, 2500),
      admin_reply: "",
      status: "open",
      admin_seen: false,
      is_guest_contact: isGuestContact,
      guest_contact_method: needsAdminFollowup ? guestContactMethod : "",
      guest_contact_value: needsAdminFollowup ? guestContactValue : "",
      guest_topic: (body.guest_topic || "").trim().slice(0, 160),
      needs_admin_followup: needsAdminFollowup,
      ...(isGuestContact ? {} : { is_new_customer: isNewCustomer }),
    }

    const payloadMinimal = {
      user_id: base.user_id,
      user_name: base.user_name,
      product_id: base.product_id,
      product_name: base.product_name,
      product_image_url: base.product_image_url,
      product_price: base.product_price,
      message: base.message,
      admin_reply: base.admin_reply,
      status: base.status,
      admin_seen: false,
      guest_contact_method: base.guest_contact_method,
      guest_contact_value: base.guest_contact_value,
      guest_topic: base.guest_topic,
      needs_admin_followup: base.needs_admin_followup,
    }

    // tolerate schema differences: progressively minimal payload
    const candidates: Array<Record<string, unknown>> = [
      base,
      payloadMinimal,
      {
        user_id: base.user_id,
        product_id: base.product_id,
        product_name: base.product_name,
        product_image_url: base.product_image_url,
        product_price: base.product_price,
        message: base.message,
        status: base.status,
      },
      {
        user_id: base.user_id,
        product_id: base.product_id,
        message: base.message,
        status: base.status,
      },
      { message: base.message },
    ]

    let lastErr = ""
    for (const candidate of candidates) {
      try {
        const clean = Object.fromEntries(
          Object.entries(candidate).filter(([, value]) => value !== undefined && value !== null && value !== "")
        )
        await pb.collection(CHAT_COLLECTION).create(clean)
        return NextResponse.json({ ok: true, collection: CHAT_COLLECTION })
      } catch (err) {
        lastErr =
          err instanceof Error
            ? err.message
            : typeof err === "object" && err && "message" in err
              ? String((err as { message?: unknown }).message || "")
              : "Gagal create chat"
      }
    }

    return NextResponse.json({ error: lastErr || "Gagal create chat." }, { status: 400 })
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : typeof err === "object" && err && "message" in err
          ? String((err as { message?: unknown }).message || "")
          : "Server error"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

