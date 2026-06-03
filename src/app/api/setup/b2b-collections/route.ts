import { NextResponse } from "next/server"
import { ensureB2bCollections } from "@/lib/b2bPocketBaseSetup"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"

/** Setup koleksi B2B (superuser env). Untuk admin UI gunakan POST /api/admin/b2b/setup. */
export async function POST() {
  const pb = createServerPocketBase()
  const ok = await ensurePocketBaseAdmin(pb)
  if (!ok) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Admin auth failed. Set POCKETBASE_ADMIN_EMAIL dan POCKETBASE_ADMIN_PASSWORD di .env.local.",
      },
      { status: 500 },
    )
  }

  const result = await ensureB2bCollections(pb)
  return NextResponse.json(result)
}
