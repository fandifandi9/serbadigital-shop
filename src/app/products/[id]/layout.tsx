import type { Metadata } from "next"
import PocketBase from "pocketbase"
import { buildPublicMetadata } from "@/lib/seo"
import { pbFile } from "@/lib/pbImage"

const PB_URL =
  process.env.NEXT_PUBLIC_POCKETBASE_URL || process.env.POCKETBASE_URL || "http://127.0.0.1:8090"

type Props = {
  params: Promise<{ id: string }>
  children: React.ReactNode
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params

  try {
    const pb = new PocketBase(PB_URL)
    const product = await pb.collection("products").getOne<{
      id: string
      name_id?: string
      name_en?: string
      description_id?: string
      description_en?: string
      image?: string
      is_active?: boolean
    }>(id)

    if (!product.is_active) {
      return buildPublicMetadata({ title: "Produk", path: `/products/${id}` })
    }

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
      path: `/products/${id}`,
      imagePath,
    })
  } catch {
    return buildPublicMetadata({ title: "Produk", path: `/products/${id}` })
  }
}

export default function ProductDetailLayout({ children }: Props) {
  return children
}
