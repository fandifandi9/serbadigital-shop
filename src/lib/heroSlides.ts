import { pbFile } from "@/lib/pbImage"

export const HERO_SLIDES_COLLECTION = "hero_slides"

export const HERO_SLIDE_MAX_COUNT = 12
export const HERO_IMAGE_MAX_BYTES = 8 * 1024 * 1024
/** PB menolak sort `created` pada koleksi ini; pakai sort_order saja. */
export const HERO_SLIDES_SORT = "sort_order"

export type HeroSlideRecord = {
  id: string
  created?: string
  image?: string
  title_id?: string
  title_en?: string
  alt_id?: string
  alt_en?: string
  link_url?: string
  sort_order?: number
  is_active?: boolean
  object_position?: string
}

export type HeroDisplaySlide = {
  id: string
  src: string
  altId: string
  altEn: string
  titleId: string
  titleEn: string
  linkUrl: string
  objectPosition: string
}

const HERO_IMG = "?auto=format&fit=crop&w=1920&q=88"

/** Fallback jika belum ada slide aktif di PocketBase. */
export const FALLBACK_HERO_SLIDES: HeroDisplaySlide[] = [
  {
    id: "fallback-camera",
    src: `https://images.unsplash.com/photo-1516035069371-29a1b244cc32${HERO_IMG}`,
    altId: "Kamera digital & fotografi",
    altEn: "Digital cameras & photography",
    titleId: "",
    titleEn: "",
    linkUrl: "",
    objectPosition: "50% 42%",
  },
  {
    id: "fallback-drone",
    src: `https://images.unsplash.com/photo-1743357017900-452e072b378b${HERO_IMG}`,
    altId: "Drone & aerial gear",
    altEn: "Drones & aerial gear",
    titleId: "",
    titleEn: "",
    linkUrl: "",
    objectPosition: "50% 45%",
  },
]

export function heroSlideImageUrl(record: Pick<HeroSlideRecord, "id" | "image">): string {
  const file = String(record.image || "").trim()
  if (!file) return ""
  return pbFile(HERO_SLIDES_COLLECTION, record.id, file)
}

export function normalizeObjectPosition(raw?: string): string {
  const v = String(raw || "").trim()
  if (!v) return "50% 50%"
  return v
}

export function recordToDisplaySlide(record: HeroSlideRecord): HeroDisplaySlide | null {
  const src = heroSlideImageUrl(record)
  if (!src) return null
  return {
    id: record.id,
    src,
    altId: String(record.alt_id || record.title_id || "Hero produk").trim(),
    altEn: String(record.alt_en || record.title_en || "Product hero").trim(),
    titleId: String(record.title_id || "").trim(),
    titleEn: String(record.title_en || "").trim(),
    linkUrl: String(record.link_url || "").trim(),
    objectPosition: normalizeObjectPosition(record.object_position),
  }
}

export async function fetchActiveHeroSlides(): Promise<HeroDisplaySlide[]> {
  try {
    const res = await fetch("/api/hero-slides", { cache: "no-store" })
    if (!res.ok) return []
    const data = (await res.json()) as { slides?: HeroDisplaySlide[] }
    return Array.isArray(data.slides) ? data.slides : []
  } catch {
    return []
  }
}

export function isHeroCollectionMissingError(err: unknown): boolean {
  const msg = String((err as { message?: string })?.message || err || "").toLowerCase()
  return msg.includes("missing") || msg.includes("not found") || msg.includes("404")
}

export function isPocketBaseAdminEnvError(message?: string): boolean {
  const m = String(message || "").toLowerCase()
  return m.includes("pocketbase admin") || m.includes("pocketbase_admin")
}
