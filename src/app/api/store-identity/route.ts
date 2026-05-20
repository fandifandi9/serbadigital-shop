import { NextResponse } from "next/server"
import { BRAND_NAME, BRAND_SHORT } from "@/lib/siteBrand"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"

export const runtime = "nodejs"

/** Data toko untuk UI publik — hanya nama & URL logo (tanpa kunci gateway). */
export async function GET() {
  try {
    const pb = createServerPocketBase()
    const adminOk = await ensurePocketBaseAdmin(pb)
    if (!adminOk) {
      return NextResponse.json({
        storeName: BRAND_NAME,
        storeShortName: BRAND_SHORT,
        logoUrl: null,
        version: "",
      })
    }

    const s = await pb.collection("settings").getFirstListItem<{
      id: string
      store_name?: string
      store_logo?: string
      updated?: string
    }>("id != ''")

    const name = String(s.store_name || "").trim() || BRAND_NAME
    let logoUrl: string | null = null
    const logoFile = String(s.store_logo || "").trim()
    if (logoFile) {
      const base = pb.files.getURL(s, logoFile)
      const v = s.updated != null ? String(s.updated) : ""
      logoUrl = v ? `${base}${base.includes("?") ? "&" : "?"}v=${encodeURIComponent(v)}` : base
    }

    const version = s.updated != null ? String(s.updated) : s.id || ""

    return NextResponse.json(
      {
        storeName: name,
        storeShortName: name.replace(/\.ID$/i, "").trim() || BRAND_SHORT,
        logoUrl,
        version,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        },
      },
    )
  } catch {
    return NextResponse.json({
      storeName: BRAND_NAME,
      storeShortName: BRAND_SHORT,
      logoUrl: null,
      version: "",
    })
  }
}
