import { NextResponse } from "next/server"
import { verifyAdminBearer } from "@/lib/adminApiAuth"
import { HERO_SLIDES_COLLECTION } from "@/lib/heroSlides"
import { ensureHeroSlidesCollection } from "@/lib/pocketbaseEnsureCollections"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"

export const runtime = "nodejs"

type RouteCtx = { params: Promise<{ id: string }> }

async function adminPb(req: Request) {
  const isAdmin = await verifyAdminBearer(req)
  if (!isAdmin) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) }

  const pb = createServerPocketBase()
  if (!(await ensurePocketBaseAdmin(pb))) {
    return {
      error: NextResponse.json({ error: "PocketBase admin tidak dikonfigurasi di .env" }, { status: 500 }),
    }
  }
  await ensureHeroSlidesCollection(pb)
  return { pb }
}

export async function PATCH(req: Request, { params }: RouteCtx) {
  try {
    const ctx = await adminPb(req)
    if (ctx.error) return ctx.error
    const { id } = await params

    const contentType = req.headers.get("content-type") || ""
    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData()
      const payload = new FormData()
      for (const [key, value] of form.entries()) {
        if (value instanceof File) payload.append(key, value)
        else payload.append(key, String(value))
      }
      const updated = await ctx.pb!.collection(HERO_SLIDES_COLLECTION).update(id, payload)
      return NextResponse.json({ item: updated })
    }

    const body = (await req.json()) as Record<string, unknown>
    const updated = await ctx.pb!.collection(HERO_SLIDES_COLLECTION).update(id, body)
    return NextResponse.json({ item: updated })
  } catch (err) {
    console.error("ADMIN HERO PATCH:", err)
    return NextResponse.json({ error: "Gagal memperbarui slide" }, { status: 500 })
  }
}

export async function DELETE(req: Request, { params }: RouteCtx) {
  try {
    const ctx = await adminPb(req)
    if (ctx.error) return ctx.error
    const { id } = await params
    await ctx.pb!.collection(HERO_SLIDES_COLLECTION).delete(id)
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error("ADMIN HERO DELETE:", err)
    return NextResponse.json({ error: "Gagal menghapus slide" }, { status: 500 })
  }
}
