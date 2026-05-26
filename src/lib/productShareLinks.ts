import { absoluteUrl } from "@/lib/siteBrand"
import { productSlug } from "@/lib/productSlug"

export function productPublicUrl(product: { id: string; name_id?: string; name_en?: string }): string {
  const id = String(product.id || "").trim()
  if (!id) return absoluteUrl("/products")
  return absoluteUrl(`/products/${productSlug(product)}`)
}

/** @deprecated — gunakan productPublicUrl({ id, name_id }) */
export function productPublicUrlById(productId: string): string {
  const id = String(productId || "").trim()
  if (!id) return absoluteUrl("/products")
  return absoluteUrl(`/products/${id}`)
}

/** Teks produk untuk WhatsApp — URL absolut agar bisa diklik di HP pelanggan. */
export function formatProductShareLines(
  products: Array<{ id: string; name_id?: string; name_en?: string; title?: string; price?: number }>,
): string[] {
  return products.map((p) => {
    const title = (p.title || p.name_id || "Produk").trim()
    const url = productPublicUrl(p)
    const priceLine =
      typeof p.price === "number" && p.price > 0 ? `\nRp ${p.price.toLocaleString("id-ID")}` : ""
    return `${title}${priceLine}\n${url}`
  })
}

/** Perluas path relatif /products/... ke URL penuh sebelum kirim WA. */
export function expandProductLinksForWhatsApp(text: string): string {
  const base = absoluteUrl("")
  let out = text.replace(/Link produk:\s*(\/products\/[^\s\n]+)/gi, (_, path: string) => {
    return `Link produk: ${base}${path}`
  })
  out = out.replace(/(?<![\w:/])(\/products\/[A-Za-z0-9_-]+)/g, `${base}$1`)
  return out
}
