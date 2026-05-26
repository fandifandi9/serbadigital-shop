import { NextResponse } from "next/server"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"

export const runtime = "nodejs"

/** Nomor WhatsApp toko (publik). */
export async function GET() {
  try {
    const pb = createServerPocketBase()
    if (!(await ensurePocketBaseAdmin(pb))) {
      return NextResponse.json({ whatsapp: "" })
    }
    const s = await pb.collection("settings").getFirstListItem<{ social_whatsapp?: string }>("id != ''")
    return NextResponse.json(
      { whatsapp: String(s.social_whatsapp || "").trim() },
      { headers: { "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300" } },
    )
  } catch {
    return NextResponse.json({ whatsapp: "" })
  }
}
