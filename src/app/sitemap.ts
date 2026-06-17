import type { MetadataRoute } from "next"
import { CATEGORIES_COLLECTION, categoryProductKey, type CategoryRecord } from "@/lib/categories"
import { createServerPocketBase } from "@/lib/pocketbaseServer"
import { siteUrl } from "@/lib/siteBrand"
import { productSlug } from "@/lib/productSlug"

/** Regenerasi sitemap berkala agar produk/kategori baru ikut terindeks tanpa rebuild penuh. */
export const revalidate = 3600

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl()
  const now = new Date()

  const staticPages: MetadataRoute.Sitemap = [
    { url: base, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${base}/products`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/about`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${base}/contact`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${base}/kebijakan-privasi`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: `${base}/syarat-ketentuan`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: `${base}/pengiriman-retur`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: `${base}/garansi-produk`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: `${base}/affiliate`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: `${base}/b2b`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
  ]

  try {
    const pb = createServerPocketBase()

    const [products, categories] = await Promise.all([
      pb.collection("products").getFullList<{
        id: string
        name_id?: string
        name_en?: string
        created?: string
      }>({
        filter: "is_active = true",
        fields: "id,name_id,name_en,created",
        sort: "-created",
      }),
      pb.collection(CATEGORIES_COLLECTION).getFullList<CategoryRecord>({
        filter: "is_active = true",
        fields: "id,slug,name_id,created",
        sort: "sort_order,name_id",
      }).catch(() => [] as CategoryRecord[]),
    ])

    const productEntries: MetadataRoute.Sitemap = products.map((p) => ({
      url: `${base}/products/${productSlug(p)}`,
      lastModified: p.created ? new Date(p.created) : now,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    }))

    const categoryEntries: MetadataRoute.Sitemap = categories.map((c) => {
      const key = categoryProductKey(c)
      return {
        url: `${base}/products?category=${encodeURIComponent(key)}`,
        lastModified: c.created ? new Date(c.created) : now,
        changeFrequency: "weekly" as const,
        priority: 0.7,
      }
    })

    return [...staticPages, ...categoryEntries, ...productEntries]
  } catch (err) {
    if (process.env.NODE_ENV === "development") {
      console.error("SITEMAP: gagal memuat produk/kategori", err)
    }
    return staticPages
  }
}
