import type PocketBase from "pocketbase"
import { pbFile } from "@/lib/pbImage"
import { parseOrderItems, resolveReviewTargetFromItem } from "@/lib/orderReviewTarget"

export type ReviewRow = {
  id: string
  product_id?: string
  variant_id?: string
  order_id?: string
  user_id?: string
  user_name?: string
  user_avatar?: string
  rating?: number
  comment?: string
  is_visible?: boolean
  created: string
}

export type ProductMeta = {
  id: string
  name_id?: string
  name_en?: string
  brand?: string
  sku?: string
  price?: number
  image?: string[]
}

export type VariantMeta = {
  id: string
  product_id?: string
  name?: string
  value?: string
  sku_varian?: string
  image?: string
}

export type EnrichedReview = ReviewRow & {
  productTitle: string
  productBrand: string
  productSku: string
  productPrice: number
  productImageUrl: string
  variantLabel: string
  productIdResolved: string
  productFound: boolean
}

function cleanTitle(...candidates: (string | undefined | null)[]): string {
  for (const c of candidates) {
    const t = String(c || "").trim()
    if (t.length >= 2) return t
  }
  return "Produk tidak dikenal"
}

async function loadProductMap(pb: PocketBase, ids: string[]): Promise<Map<string, ProductMeta>> {
  const map = new Map<string, ProductMeta>()
  await Promise.all(
    ids.map(async (id) => {
      try {
        const p = await pb.collection("products").getOne<ProductMeta>(id, {
          fields: "id,name_id,name_en,brand,sku,price,image",
        })
        map.set(id, p)
      } catch {
        /* skip */
      }
    }),
  )
  return map
}

async function loadVariantMap(pb: PocketBase, ids: string[]): Promise<Map<string, VariantMeta>> {
  const map = new Map<string, VariantMeta>()
  await Promise.all(
    ids.map(async (id) => {
      try {
        const v = await pb.collection("product_variants").getOne<VariantMeta>(id, {
          fields: "id,product_id,name,value,sku_varian,image",
        })
        map.set(id, v)
      } catch {
        /* skip */
      }
    }),
  )
  return map
}

async function loadOrderItemNames(
  pb: PocketBase,
  orderIds: string[],
): Promise<Map<string, { productId: string; variantId: string; name: string }>> {
  const map = new Map<string, { productId: string; variantId: string; name: string }>()
  await Promise.all(
    orderIds.map(async (orderId) => {
      try {
        const order = await pb.collection("orders").getOne<{ items?: unknown }>(orderId, {
          fields: "id,items",
        })
        for (const item of parseOrderItems(order.items)) {
          const { productId, variantId } = resolveReviewTargetFromItem(item)
          const name = String(item.name || "").trim()
          if (productId && name) {
            map.set(`${orderId}:${productId}:${variantId}`, { productId, variantId, name })
            map.set(`${orderId}:${productId}:`, { productId, variantId, name })
          }
        }
      } catch {
        /* skip */
      }
    }),
  )
  return map
}

export async function enrichReviewsForAdmin(
  pb: PocketBase,
  rows: ReviewRow[],
): Promise<EnrichedReview[]> {
  const productIds = new Set<string>()
  const variantIds = new Set<string>()
  const orderIds = new Set<string>()

  for (const row of rows) {
    if (row.product_id) productIds.add(row.product_id)
    if (row.variant_id) variantIds.add(row.variant_id)
    if (row.order_id) orderIds.add(row.order_id)
  }

  const [products, variants, orderNames] = await Promise.all([
    loadProductMap(pb, [...productIds]),
    loadVariantMap(pb, [...variantIds]),
    loadOrderItemNames(pb, [...orderIds]),
  ])

  for (const v of variants.values()) {
    if (v.product_id) productIds.add(v.product_id)
  }

  const missingProductIds = [...productIds].filter((id) => !products.has(id))
  if (missingProductIds.length > 0) {
    const extra = await loadProductMap(pb, missingProductIds)
    extra.forEach((p, id) => products.set(id, p))
  }

  return rows.map((row) => {
    let resolvedProductId = String(row.product_id || "").trim()
    const variant = row.variant_id ? variants.get(row.variant_id) : undefined

    if (!products.has(resolvedProductId) && variant?.product_id) {
      resolvedProductId = String(variant.product_id).trim()
    }

    const product = resolvedProductId ? products.get(resolvedProductId) : undefined
    const orderKey = row.order_id
      ? `${row.order_id}:${resolvedProductId}:${row.variant_id || ""}`
      : ""
    const orderFallback =
      orderNames.get(orderKey) ||
      (row.order_id && resolvedProductId
        ? orderNames.get(`${row.order_id}:${resolvedProductId}:`)
        : undefined)

    const productTitle = cleanTitle(
      product?.name_id,
      product?.name_en,
      orderFallback?.name,
      variant?.value ? `${variant.name || "Varian"} ${variant.value}` : "",
    )

    const variantLabel = variant
      ? [variant.name, variant.value].filter(Boolean).join(": ") +
        (variant.sku_varian ? ` · ${variant.sku_varian}` : "")
      : ""

    const imageFile =
      variant?.image && row.variant_id
        ? pbFile("product_variants", row.variant_id, variant.image)
        : product?.image?.[0] && resolvedProductId
          ? pbFile("products", resolvedProductId, product.image[0])
          : ""

    return {
      ...row,
      productIdResolved: resolvedProductId,
      productFound: Boolean(product),
      productTitle,
      productBrand: String(product?.brand || "").trim(),
      productSku: String(product?.sku || variant?.sku_varian || "").trim(),
      productPrice: Math.max(0, Number(product?.price) || 0),
      productImageUrl: imageFile,
      variantLabel,
    }
  })
}
