/**
 * SEO-friendly product URL slugs.
 *
 * Format: /products/nama-produk-kebab-case-pbRecordId
 * Contoh: /products/costa-bulles-12-bi-color-air-tube-z3m0o72412deqf7
 *
 * Backward compatible: pure PocketBase ID (/products/z3m0o72412deqf7) tetap berfungsi.
 */

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80)
}

export function productSlug(product: { id: string; name_id?: string; name_en?: string }): string {
  const name = (product.name_id || product.name_en || "").trim()
  const slug = slugify(name)
  if (!slug) return product.id
  return `${slug}-${product.id}`
}

export function productUrl(product: { id: string; name_id?: string; name_en?: string }): string {
  return `/products/${productSlug(product)}`
}

export function extractProductId(slugOrId: string): string {
  if (!slugOrId.includes("-")) return slugOrId
  const parts = slugOrId.split("-")
  return parts[parts.length - 1]
}
