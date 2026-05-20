import { NextResponse } from "next/server"
import {
  HERO_SLIDE_MAX_COUNT,
  HERO_SLIDES_COLLECTION,
  HERO_SLIDES_SORT,
  recordToDisplaySlide,
  type HeroSlideRecord,
} from "@/lib/heroSlides"
import { ensureHeroSlidesCollection } from "@/lib/pocketbaseEnsureCollections"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"

export const runtime = "nodejs"

export async function GET() {
  try {
    const pb = createServerPocketBase()
    const adminOk = await ensurePocketBaseAdmin(pb)
    if (!adminOk) {
      return NextResponse.json({ slides: [] })
    }

    await ensureHeroSlidesCollection(pb)

    const res = await pb.collection(HERO_SLIDES_COLLECTION).getList<HeroSlideRecord>(1, HERO_SLIDE_MAX_COUNT, {
      filter: "is_active = true",
      sort: HERO_SLIDES_SORT,
    })

    const slides = res.items.map(recordToDisplaySlide).filter((s) => Boolean(s))
    return NextResponse.json({ slides })
  } catch (err) {
    console.error("PUBLIC HERO SLIDES:", err)
    return NextResponse.json({ slides: [] })
  }
}
