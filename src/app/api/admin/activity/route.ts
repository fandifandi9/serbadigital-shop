import { NextResponse } from "next/server"
import { getAuthenticatedUserId } from "@/lib/apiSecurity"
import { verifyAdminBearer } from "@/lib/adminApiAuth"
import { AFFILIATE_COLLECTIONS } from "@/lib/affiliate"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"
import { ADMIN_ACTIVITY_COLLECTION, type AdminActivityType } from "@/lib/adminActivity"
import { checkRateLimit } from "@/lib/rateLimit"

export const runtime = "nodejs"

const ALLOWED_TYPES = new Set<AdminActivityType>([
  "affiliate_application",
  "order_created",
  "payment_proof",
  "discussion",
  "info",
])

async function userMayPostActivity(
  pb: ReturnType<typeof createServerPocketBase>,
  type: AdminActivityType,
  userId: string,
  refId: string,
): Promise<boolean> {
  const ref = refId.trim()
  if (!ref) return false

  try {
    if (type === "order_created" || type === "payment_proof") {
      const order = await pb.collection("orders").getOne<{ user_id?: string }>(ref, { fields: "user_id" })
      return String(order.user_id || "").trim() === userId
    }
    if (type === "affiliate_application") {
      const app = await pb.collection(AFFILIATE_COLLECTIONS.applications).getOne<{ user?: string }>(ref, {
        fields: "user",
      })
      return String(app.user || "").trim() === userId
    }
  } catch {
    return false
  }
  return false
}

export async function GET() {
  return NextResponse.json({ ok: true, path: "/api/admin/activity" })
}

export async function POST(req: Request) {
  try {
    const rl = checkRateLimit(req, "api:admin-activity", 30, 60_000)
    if (!rl.ok) {
      return NextResponse.json({ error: "Terlalu banyak permintaan." }, { status: 429 })
    }

    const authHeader = req.headers.get("authorization")
    const isAdmin = await verifyAdminBearer(req)
    const userId = await getAuthenticatedUserId(authHeader)

    if (!isAdmin && !userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = (await req.json().catch(() => ({}))) as {
      type?: string
      title?: string
      message?: string
      link?: string
      ref_id?: string
    }

    const type = String(body.type || "").trim() as AdminActivityType
    const title = String(body.title || "").trim()
    const message = String(body.message || "").trim()
    const refId = String(body.ref_id || "").trim()

    if (!ALLOWED_TYPES.has(type) || !title || !message) {
      return NextResponse.json({ error: "Payload tidak valid" }, { status: 400 })
    }

    if (type === "info" || type === "discussion") {
      if (!isAdmin) {
        return NextResponse.json({ error: "Akses ditolak" }, { status: 403 })
      }
    } else if (!isAdmin) {
      if (!userId) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
      }
      const pbCheck = createServerPocketBase()
      const adminOk = await ensurePocketBaseAdmin(pbCheck)
      if (!adminOk) {
        return NextResponse.json({ error: "Server tidak dikonfigurasi" }, { status: 500 })
      }
      const allowed = await userMayPostActivity(pbCheck, type, userId, refId)
      if (!allowed) {
        return NextResponse.json({ error: "Akses ditolak" }, { status: 403 })
      }
    }

    const pb = createServerPocketBase()
    const ok = await ensurePocketBaseAdmin(pb)
    if (!ok) {
      return NextResponse.json({ error: "PocketBase admin tidak dikonfigurasi" }, { status: 500 })
    }

    const record = await pb.collection(ADMIN_ACTIVITY_COLLECTION).create({
      type,
      title,
      message,
      link: String(body.link || "").trim(),
      ref_id: refId,
      is_read: false,
    })

    return NextResponse.json({ ok: true, id: record.id })
  } catch (err) {
    console.error("ADMIN ACTIVITY API:", err)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
