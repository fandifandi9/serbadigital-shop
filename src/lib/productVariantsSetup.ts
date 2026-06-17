import type PocketBase from "pocketbase"
import { pocketbaseAdminRequest } from "@/lib/pocketbaseAdminHttp"

type CollectionField = { name: string; type: string; [key: string]: unknown }

function collectionFields(col: { fields?: CollectionField[]; schema?: CollectionField[] }): CollectionField[] {
  return col.fields || col.schema || []
}

/** Tambah compare_price_varian ke product_variants (idempotent, PB v0.23+). */
export async function ensureComparePriceVarianField(pb: PocketBase): Promise<string> {
  const res = await pocketbaseAdminRequest(pb, `/api/collections/${encodeURIComponent("product_variants")}`)
  if (!res.ok) return `error: koleksi product_variants HTTP ${res.status}`

  const col = (await res.json()) as {
    id: string
    fields?: CollectionField[]
    schema?: CollectionField[]
  }

  const existing = collectionFields(col).map((f) => f.name)
  if (existing.includes("compare_price_varian")) {
    return "all fields exist"
  }

  const merged = [
    ...collectionFields(col),
    { name: "compare_price_varian", type: "number", required: false },
  ]

  const patch = await pocketbaseAdminRequest(pb, `/api/collections/${col.id}`, {
    method: "PATCH",
    body: JSON.stringify({ fields: merged }),
  })

  if (!patch.ok) {
    const text = await patch.text().catch(() => "")
    return `error: ${text || `HTTP ${patch.status}`}`
  }

  return "added: compare_price_varian"
}

export async function hasComparePriceVarianField(pb: PocketBase): Promise<boolean> {
  const res = await pocketbaseAdminRequest(pb, `/api/collections/${encodeURIComponent("product_variants")}`)
  if (!res.ok) return false
  const col = (await res.json()) as { fields?: CollectionField[]; schema?: CollectionField[] }
  return collectionFields(col).some((f) => f.name === "compare_price_varian")
}
