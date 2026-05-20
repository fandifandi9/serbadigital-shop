import { NextResponse } from "next/server"
import { verifyAdminBearer } from "@/lib/adminApiAuth"
import {
  HERO_SLIDE_MAX_COUNT,
  HERO_SLIDES_COLLECTION,
  HERO_SLIDES_SORT,
  type HeroSlideRecord,
} from "@/lib/heroSlides"
import { ensureHeroSlidesCollection } from "@/lib/pocketbaseEnsureCollections"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"

export const runtime = "nodejs"

async function adminPbFromRequest(req: Request) {
  const isAdmin = await verifyAdminBearer(req)
  if (!isAdmin) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) }

  const pb = createServerPocketBase()
  const adminOk = await ensurePocketBaseAdmin(pb)
  if (!adminOk) {
    return {
      error: NextResponse.json(
        {
          error:
            "PocketBase admin belum dikonfigurasi. Isi POCKETBASE_ADMIN_EMAIL dan POCKETBASE_ADMIN_PASSWORD di .env.",
        },
        { status: 500 },
      ),
    }
  }

  const ensured = await ensureHeroSlidesCollection(pb)
  if (!ensured.ok) {
    return {
      error: NextResponse.json(
        { error: ensured.error || "Gagal membuat koleksi hero_slides", setup: ensured },
        { status: 500 },
      ),
    }
  }

  return { pb, setup: ensured }
}

export async function GET(req: Request) {
  try {
    const ctx = await adminPbFromRequest(req)
    if ("error" in ctx && ctx.error) return ctx.error

    const res = await ctx.pb!.collection(HERO_SLIDES_COLLECTION).getList<HeroSlideRecord>(
      1,
      HERO_SLIDE_MAX_COUNT,
      { sort: HERO_SLIDES_SORT },
    )
    return NextResponse.json({ items: res.items, setup: ctx.setup })
  } catch (err) {
    console.error("ADMIN HERO GET:", err)
    return NextResponse.json({ error: "Gagal memuat slide hero" }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await adminPbFromRequest(req)
    if ("error" in ctx && ctx.error) return ctx.error

    const count = await ctx.pb!.collection(HERO_SLIDES_COLLECTION).getList(1, 1)
    if (count.totalItems >= HERO_SLIDE_MAX_COUNT) {
      return NextResponse.json({ error: `Maksimal ${HERO_SLIDE_MAX_COUNT} slide` }, { status: 400 })
    }

    const form = await req.formData()
    const image = form.get("image")
    if (!(image instanceof File) || image.size <= 0) {
      return NextResponse.json({ error: "Gambar wajib" }, { status: 400 })
    }

    const payload = new FormData()
    payload.append("image", image)
    for (const key of [
      "title_id",
      "title_en",
      "alt_id",
      "alt_en",
      "link_url",
      "sort_order",
      "is_active",
      "object_position",
    ]) {
      const v = form.get(key)
      if (v !== null && v !== undefined) payload.append(key, String(v))
    }

    const created = await ctx.pb!.collection(HERO_SLIDES_COLLECTION).create(payload)
    return NextResponse.json({ item: created })
  } catch (err) {
    console.error("ADMIN HERO POST:", err)
    return NextResponse.json({ error: "Gagal menyimpan slide" }, { status: 500 })
  }
}
