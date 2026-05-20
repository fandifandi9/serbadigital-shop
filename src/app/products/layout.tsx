import type { Metadata } from "next"
import { buildPublicMetadata } from "@/lib/seo"

export const metadata: Metadata = buildPublicMetadata({
  title: "Produk",
  description: "Katalog kamera, drone, gadget, dan aksesori — filter, cari, dan belanja di SERBADIGITAL.ID.",
  path: "/products",
})

export default function ProductsLayout({ children }: { children: React.ReactNode }) {
  return children
}
