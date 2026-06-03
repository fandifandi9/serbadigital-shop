import { NextResponse } from "next/server"
import { verifyAdminBearer } from "@/lib/adminApiAuth"
import { B2B_COLLECTIONS, type B2bTier } from "@/lib/b2b"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"

export const runtime = "nodejs"

async function adminPbFromRequest(req: Request) {
  const isAdmin = await verifyAdminBearer(req)
  if (!isAdmin) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) }

  const pb = createServerPocketBase()
  if (!(await ensurePocketBaseAdmin(pb))) {
    return {
      error: NextResponse.json(
        {
          error:
            "POCKETBASE_ADMIN_EMAIL / PASSWORD belum dikonfigurasi di server (.env.local).",
        },
        { status: 500 },
      ),
    }
  }
  return { pb }
}

export async function GET(req: Request) {
  const session = await adminPbFromRequest(req)
  if ("error" in session && session.error) return session.error

  try {
    const tiers = await session.pb!
      .collection(B2B_COLLECTIONS.tiers)
      .getFullList<B2bTier>({ sort: "sort_order,name" })
    return NextResponse.json({ items: tiers, needsSetup: false })
  } catch (err) {
    const status = (err as { status?: number })?.status
    if (status === 404) {
      return NextResponse.json({
        items: [] as B2bTier[],
        needsSetup: true,
        message: "Koleksi b2b_tiers belum ada. Klik Setup koleksi B2B.",
      })
    }
    console.error("[B2B Tiers GET]", err)
    return NextResponse.json({ error: "Gagal memuat tier" }, { status: 500 })
  }
}

export async function POST(req: Request) {
  const session = await adminPbFromRequest(req)
  if ("error" in session && session.error) return session.error

  try {
    const body = (await req.json()) as { name?: string; slug?: string; sort_order?: number }
    const name = String(body.name || "").trim()
    if (!name) {
      return NextResponse.json({ error: "Nama tier wajib" }, { status: 400 })
    }
    const slug =
      String(body.slug || "")
        .trim()
        .toLowerCase()
        .replace(/\s+/g, "-")
        .replace(/[^a-z0-9-]/g, "") ||
      name
        .toLowerCase()
        .replace(/\s+/g, "-")
        .replace(/[^a-z0-9-]/g, "")

    const existing = await session.pb!.collection(B2B_COLLECTIONS.tiers).getFullList({ fields: "id" })
    const created = await session.pb!.collection(B2B_COLLECTIONS.tiers).create({
      name,
      slug,
      sort_order: Number(body.sort_order) || existing.length + 1,
      is_active: true,
    })
    return NextResponse.json({ item: created })
  } catch (err) {
    const status = (err as { status?: number })?.status
    if (status === 404) {
      return NextResponse.json(
        { error: "Koleksi b2b_tiers belum ada. Klik «Setup koleksi B2B» terlebih dahulu." },
        { status: 404 },
      )
    }
    console.error("[B2B Tiers POST]", err)
    return NextResponse.json({ error: "Gagal membuat tier" }, { status: 500 })
  }
}

export async function PATCH(req: Request) {
  const session = await adminPbFromRequest(req)
  if ("error" in session && session.error) return session.error

  try {
    const body = (await req.json()) as { id?: string; name?: string; is_active?: boolean }
    const id = String(body.id || "").trim()
    if (!id) return NextResponse.json({ error: "ID tier wajib" }, { status: 400 })

    const patch: Record<string, unknown> = {}
    if (body.name != null) patch.name = String(body.name).trim()
    if (body.is_active != null) patch.is_active = Boolean(body.is_active)

    const updated = await session.pb!.collection(B2B_COLLECTIONS.tiers).update(id, patch)
    return NextResponse.json({ item: updated })
  } catch (err) {
    console.error("[B2B Tiers PATCH]", err)
    return NextResponse.json({ error: "Gagal mengubah tier" }, { status: 500 })
  }
}
