import { NextResponse } from "next/server"
import { verifyAdminBearer } from "@/lib/adminApiAuth"
import { ensureStoreCollections } from "@/lib/pocketbaseEnsureCollections"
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
            "Set POCKETBASE_ADMIN_EMAIL dan POCKETBASE_ADMIN_PASSWORD di .env lalu restart npm run dev.",
          adminConfigured: false,
        },
        { status: 500 },
      )
    }

    const result = await ensureStoreCollections(pb)
    return NextResponse.json({ ...result, adminConfigured: true })
  } catch (err) {
    console.error("ENSURE COLLECTIONS:", err)
    return NextResponse.json({ ok: false, error: "Gagal menyiapkan koleksi PocketBase" }, { status: 500 })
  }
}
