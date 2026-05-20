import type PocketBase from "pocketbase"
import {
  POCKETBASE_HERO_SLIDES_LIST_RULE,
  POCKETBASE_HERO_SLIDES_VIEW_RULE,
} from "@/lib/pocketbaseCollectionRules"
import { HERO_SLIDES_COLLECTION } from "@/lib/heroSlides"
import { pocketbaseAdminRequest, pocketbaseCollectionExists } from "@/lib/pocketbaseAdminHttp"

export const REVIEWS_COLLECTION = "reviews"

export type EnsureCollectionResult = {
  name: string
  ok: boolean
  created: boolean
  error?: string
}

const textField = (name: string, max = 0) => ({
  name,
  type: "text",
  required: false,
  ...(max > 0 ? { max } : {}),
})

const heroSlideFieldDefs = () => [
  {
    name: "image",
    type: "file",
    required: true,
    maxSelect: 1,
    maxSize: 8388608,
    mimeTypes: ["image/jpeg", "image/png", "image/webp"],
  },
  textField("title_id", 120),
  textField("title_en", 120),
  textField("alt_id", 200),
  textField("alt_en", 200),
  { name: "link_url", type: "url", required: false },
  { name: "sort_order", type: "number", required: false, onlyInt: false },
  { name: "is_active", type: "bool", required: false },
  textField("object_position", 40),
]

const reviewsFieldDefs = () => [
  textField("product_id"),
  textField("variant_id"),
  textField("order_id"),
  textField("user_id"),
  textField("user_name", 120),
  textField("user_avatar", 500),
  { name: "rating", type: "number", required: true, onlyInt: true, min: 1, max: 5 },
  { name: "comment", type: "text", required: false, max: 5000 },
  { name: "is_visible", type: "bool", required: false },
]

async function createCollection(
  pb: PocketBase,
  name: string,
  fields: Record<string, unknown>[],
  rules: {
    listRule: string
    viewRule: string
    createRule: string
    updateRule: string
    deleteRule: string
  },
): Promise<EnsureCollectionResult> {
  if (await pocketbaseCollectionExists(pb, name)) {
    return { name, ok: true, created: false }
  }

  const res = await pocketbaseAdminRequest(pb, "/api/collections", {
    method: "POST",
    body: JSON.stringify({
      name,
      type: "base",
      ...rules,
      fields,
    }),
  })

  if (res.ok) return { name, ok: true, created: true }

  const errText = await res.text().catch(() => "")
  const duplicate =
    res.status === 400 && /already exists|duplicate|unique/i.test(errText)
  if (duplicate) return { name, ok: true, created: false }

  return {
    name,
    ok: false,
    created: false,
    error: errText || `HTTP ${res.status}`,
  }
}

export async function ensureHeroSlidesCollection(pb: PocketBase): Promise<EnsureCollectionResult> {
  return createCollection(pb, HERO_SLIDES_COLLECTION, heroSlideFieldDefs(), {
    listRule: POCKETBASE_HERO_SLIDES_LIST_RULE,
    viewRule: POCKETBASE_HERO_SLIDES_VIEW_RULE,
    createRule: '@request.auth.role = "admin"',
    updateRule: '@request.auth.role = "admin"',
    deleteRule: '@request.auth.role = "admin"',
  })
}

export async function ensureReviewsCollection(pb: PocketBase): Promise<EnsureCollectionResult> {
  return createCollection(pb, REVIEWS_COLLECTION, reviewsFieldDefs(), {
    listRule: '@request.auth.role = "admin" || is_visible = true',
    viewRule: '@request.auth.role = "admin" || is_visible = true',
    createRule: '@request.auth.id != ""',
    updateRule: '@request.auth.role = "admin"',
    deleteRule: '@request.auth.role = "admin"',
  })
}

export async function ensureStoreCollections(pb: PocketBase): Promise<{
  ok: boolean
  hero_slides: EnsureCollectionResult
  reviews: EnsureCollectionResult
}> {
  const hero_slides = await ensureHeroSlidesCollection(pb)
  const reviews = await ensureReviewsCollection(pb)
  return {
    ok: hero_slides.ok && reviews.ok,
    hero_slides,
    reviews,
  }
}
