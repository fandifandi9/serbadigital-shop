import type { MetadataRoute } from "next"
import PocketBase from "pocketbase"
import { siteUrl } from "@/lib/siteBrand"
import { productSlug } from "@/lib/productSlug"

const PB_URL =
  process.env.NEXT_PUBLIC_POCKETBASE_URL || process.env.POCKETBASE_URL || "http://127.0.0.1:8090"

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl()
  const now = new Date()

  const staticPages: MetadataRoute.Sitemap = [
    { url: base, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${base}/products`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/about`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${base}/contact`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${base}/affiliate`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
  ]

  try {
    const pb = new PocketBase(PB_URL)
    const products = await pb.collection("products").getFullList<{
      id: string
      name_id?: string
      name_en?: string
      updated?: string
    }>({
      filter: "is_active = true",
      fields: "id,name_id,name_en,updated",
      sort: "-updated",
    })

    const productEntries: MetadataRoute.Sitemap = products.map((p) => ({
      url: `${base}/products/${productSlug(p)}`,
      lastModified: p.updated ? new Date(p.updated) : now,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    }))

    return [...staticPages, ...productEntries]
  } catch (err) {
    console.error("SITEMAP: gagal memuat produk", err)
    return staticPages
  }
}
