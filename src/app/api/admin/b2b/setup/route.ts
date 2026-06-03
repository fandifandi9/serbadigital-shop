import { NextResponse } from "next/server"
import { verifyAdminBearer } from "@/lib/adminApiAuth"
import { ensureB2bCollections } from "@/lib/b2bPocketBaseSetup"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"

export const runtime = "nodejs"

export async function POST(req: Request) {
  try {
    const isAdmin = await verifyAdminBearer(req)
    if (!isAdmin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const pb = createServerPocketBase()
    const adminOk = await ensurePocketBaseAdmin(pb)
    if (!adminOk) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Set POCKETBASE_ADMIN_EMAIL dan POCKETBASE_ADMIN_PASSWORD di .env.local (superuser PocketBase), lalu restart npm run dev.",
        },
        { status: 500 },
      )
    }

    const result = await ensureB2bCollections(pb)
    return NextResponse.json(result)
  } catch (err) {
    console.error("[B2B Setup]", err)
    return NextResponse.json({ ok: false, error: "Gagal setup koleksi B2B" }, { status: 500 })
  }
}
