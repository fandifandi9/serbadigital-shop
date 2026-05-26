import type { Metadata } from "next"
import PocketBase from "pocketbase"
import { buildPublicMetadata } from "@/lib/seo"
import { pbFile } from "@/lib/pbImage"
import { extractProductId, productSlug } from "@/lib/productSlug"
import { productJsonLd, breadcrumbJsonLd } from "@/lib/seoJsonLd"
import { absoluteUrl } from "@/lib/siteBrand"

const PB_URL =
  process.env.NEXT_PUBLIC_POCKETBASE_URL || process.env.POCKETBASE_URL || "http://127.0.0.1:8090"

type ProductData = {
  id: string
  name_id?: string
  name_en?: string
  description_id?: string
  description_en?: string
  image?: string
  is_active?: boolean
  price?: number
  compare_price?: number
  sku?: string
  brand?: string
  category?: string
  stock?: number
  rating_avg?: number
  rating_count?: number
  condition?: string
}

type Props = {
  params: Promise<{ id: string }>
  children: React.ReactNode
}

async function fetchProduct(slugOrId: string): Promise<ProductData | null> {
  const id = extractProductId(slugOrId)
  try {
    const pb = new PocketBase(PB_URL)
    return await pb.collection("products").getOne<ProductData>(id)
  } catch {
    return null
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id: slugOrId } = await params
  const product = await fetchProduct(slugOrId)

  if (!product || !product.is_active) {
    return buildPublicMetadata({ title: "Produk", path: `/products/${slugOrId}` })
  }

  const slug = productSlug(product)
  const name = String(product.name_id || product.name_en || "Produk").trim()
  const desc = String(product.description_id || product.description_en || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160)

  let imagePath: string | undefined
  if (product.image) {
    try {
      imagePath = pbFile("products", product.id, product.image)
    } catch {
      imagePath = undefined
    }
  }

  return buildPublicMetadata({
    title: name,
    description: desc || undefined,
    path: `/products/${slug}`,
    imagePath,
  })
}

export default async function ProductDetailLayout({ params, children }: Props) {
  const { id: slugOrId } = await params
  const product = await fetchProduct(slugOrId)

  if (!product || !product.is_active) return <>{children}</>

  const slug = productSlug(product)
  const url = absoluteUrl(`/products/${slug}`)
  const name = String(product.name_id || product.name_en || "Produk").trim()
  const desc = String(product.description_id || product.description_en || "").replace(/\s+/g, " ").trim()

  let imageUrl: string | undefined
  if (product.image) {
    try { imageUrl = pbFile("products", product.id, product.image) } catch { /* skip */ }
  }

  const jsonLd = productJsonLd({
    name,
    description: desc.slice(0, 500),
    url,
    imageUrl,
    price: Number(product.price) || 0,
    comparePrice: Number(product.compare_price) || 0,
    sku: product.sku,
    brand: product.brand,
    category: product.category,
    rating: Number(product.rating_avg) || 0,
    ratingCount: Number(product.rating_count) || 0,
    inStock: (Number(product.stock) || 0) > 0,
    condition: product.condition,
  })

  const breadcrumbs = breadcrumbJsonLd([
    { name: "Beranda", url: absoluteUrl("/") },
    { name: "Produk", url: absoluteUrl("/products") },
    { name, url },
  ])

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs) }} />
      {children}
    </>
  )
}
