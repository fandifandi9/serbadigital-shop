import { NextResponse } from "next/server"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"
import { BRAND_NAME } from "@/lib/siteBrand"

export const runtime = "nodejs"

export type PublicStoreProfile = {
  store_name: string
  store_address: string
  store_phone: string
  store_email: string
  social_instagram: string
  social_facebook: string
  social_tiktok: string
  social_youtube: string
  social_whatsapp: string
}

const EMPTY: PublicStoreProfile = {
  store_name: BRAND_NAME,
  store_address: "",
  store_phone: "",
  store_email: "",
  social_instagram: "",
  social_facebook: "",
  social_tiktok: "",
  social_youtube: "",
  social_whatsapp: "",
}

/** Profil toko untuk halaman publik (kontak, footer, WA) — baca via admin server. */
export async function GET() {
  try {
    const pb = createServerPocketBase()
    if (!(await ensurePocketBaseAdmin(pb))) {
      return NextResponse.json(EMPTY, {
        headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120" },
      })
    }

    const s = await pb.collection("settings").getFirstListItem<Record<string, unknown>>("id != ''")

    const profile: PublicStoreProfile = {
      store_name: String(s.store_name || "").trim() || BRAND_NAME,
      store_address: String(s.store_address || "").trim(),
      store_phone: String(s.store_phone || "").trim(),
      store_email: String(s.store_email || "").trim(),
      social_instagram: String(s.social_instagram || "").trim(),
      social_facebook: String(s.social_facebook || "").trim(),
      social_tiktok: String(s.social_tiktok || "").trim(),
      social_youtube: String(s.social_youtube || "").trim(),
      social_whatsapp: String(s.social_whatsapp || "").trim(),
    }

    return NextResponse.json(profile, {
      headers: { "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300" },
    })
  } catch {
    return NextResponse.json(EMPTY, {
      headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120" },
    })
  }
}
