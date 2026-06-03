import type PocketBase from "pocketbase"
import { pocketbaseAdminRequest, pocketbaseCollectionExists } from "@/lib/pocketbaseAdminHttp"

export type B2bSetupPiece = {
  name: string
  ok: boolean
  created: boolean
  error?: string
}

const ADMIN_RULES = {
  listRule: '@request.auth.role = "admin"',
  viewRule: '@request.auth.role = "admin"',
  createRule: '@request.auth.role = "admin"',
  updateRule: '@request.auth.role = "admin"',
  deleteRule: '@request.auth.role = "admin"',
}

const APP_RULES = {
  listRule: `@request.auth.id != "" && (user = @request.auth.id || @request.auth.role = "admin")`,
  viewRule: `@request.auth.id != "" && (user = @request.auth.id || @request.auth.role = "admin")`,
  createRule: `@request.auth.role = "admin"`,
  updateRule: `@request.auth.role = "admin"`,
  deleteRule: `@request.auth.role = "admin"`,
}

const PROFILE_RULES = {
  listRule: `@request.auth.id != "" && (user = @request.auth.id || @request.auth.role = "admin")`,
  viewRule: `@request.auth.id != "" && (user = @request.auth.id || @request.auth.role = "admin")`,
  createRule: `@request.auth.role = "admin"`,
  updateRule: `@request.auth.role = "admin"`,
  deleteRule: `@request.auth.role = "admin"`,
}

async function getCollectionId(pb: PocketBase, name: string): Promise<string> {
  const res = await pocketbaseAdminRequest(pb, `/api/collections/${encodeURIComponent(name)}`)
  if (!res.ok) {
    throw new Error(`Koleksi "${name}" tidak ditemukan (HTTP ${res.status})`)
  }
  const data = (await res.json()) as { id: string }
  return data.id
}

async function createB2bCollection(
  pb: PocketBase,
  name: string,
  fields: Record<string, unknown>[],
  rules: Record<string, string>,
): Promise<B2bSetupPiece> {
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

  return { name, ok: false, created: false, error: errText || `HTTP ${res.status}` }
}

async function patchCollectionRules(
  pb: PocketBase,
  name: string,
  rules: Record<string, string>,
): Promise<void> {
  const id = await getCollectionId(pb, name)
  await pocketbaseAdminRequest(pb, `/api/collections/${id}`, {
    method: "PATCH",
    body: JSON.stringify(rules),
  })
}

async function ensureProductB2bFields(pb: PocketBase): Promise<string> {
  const res = await pocketbaseAdminRequest(pb, `/api/collections/${encodeURIComponent("products")}`)
  if (!res.ok) return `products: HTTP ${res.status}`

  const col = (await res.json()) as {
    id: string
    fields?: { name: string; type: string }[]
    schema?: { name: string; type: string }[]
  }
  const existing = (col.fields || col.schema || []).map((f) => f.name)
  const toAdd: Record<string, unknown>[] = []
  if (!existing.includes("b2b_stock_min")) {
    toAdd.push({ name: "b2b_stock_min", type: "number", required: false })
  }
  if (!existing.includes("show_in_b2b_catalog")) {
    toAdd.push({ name: "show_in_b2b_catalog", type: "bool", required: false })
  }
  if (toAdd.length === 0) return "products_fields: all exist"

  const merged = [...(col.fields || col.schema || []), ...toAdd]
  const patch = await pocketbaseAdminRequest(pb, `/api/collections/${col.id}`, {
    method: "PATCH",
    body: JSON.stringify({ fields: merged }),
  })
  if (!patch.ok) {
    const t = await patch.text().catch(() => "")
    return `products_fields: ${t || patch.status}`
  }
  return `products_fields: added ${toAdd.map((f) => f.name).join(", ")}`
}

export async function ensureB2bCollections(pb: PocketBase): Promise<{
  ok: boolean
  results: Record<string, string>
  pieces: B2bSetupPiece[]
}> {
  const results: Record<string, string> = {}
  const pieces: B2bSetupPiece[] = []

  let usersId: string
  let productsId: string
  try {
    usersId = await getCollectionId(pb, "users")
    productsId = await getCollectionId(pb, "products")
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    results._error = msg
    return { ok: false, results, pieces }
  }

  const tierFields = [
    { name: "slug", type: "text", required: true },
    { name: "name", type: "text", required: true },
    { name: "description", type: "text", required: false },
    { name: "sort_order", type: "number", required: false },
    { name: "is_active", type: "bool", required: false },
  ]

  const applicationFields = [
    {
      name: "user",
      type: "relation",
      required: true,
      collectionId: usersId,
      maxSelect: 1,
    },
    { name: "company_name", type: "text", required: true },
    { name: "phone", type: "text", required: true },
    { name: "city", type: "text", required: false },
    { name: "address", type: "text", required: false },
    { name: "business_type", type: "text", required: false },
    { name: "npwp", type: "text", required: false },
    { name: "ktp_number", type: "text", required: false },
    {
      name: "status",
      type: "select",
      required: false,
      maxSelect: 1,
      values: ["pending", "approved", "rejected"],
    },
    { name: "tier", type: "text", required: false },
    { name: "admin_note", type: "text", required: false },
    { name: "reviewed_at", type: "date", required: false },
  ]

  const profileFields = [
    {
      name: "user",
      type: "relation",
      required: true,
      collectionId: usersId,
      maxSelect: 1,
    },
    { name: "tier", type: "text", required: true },
    { name: "company_name", type: "text", required: false },
    { name: "phone", type: "text", required: false },
    { name: "city", type: "text", required: false },
    {
      name: "status",
      type: "select",
      required: false,
      maxSelect: 1,
      values: ["active", "suspended"],
    },
    { name: "approved_at", type: "date", required: false },
  ]

  const priceFields = [
    {
      name: "product",
      type: "relation",
      required: true,
      collectionId: productsId,
      maxSelect: 1,
    },
    { name: "tier", type: "text", required: true },
    { name: "price", type: "number", required: true },
    { name: "is_active", type: "bool", required: false },
  ]

  const defs: Array<{ name: string; fields: Record<string, unknown>[]; rules: Record<string, string> }> = [
    { name: "b2b_tiers", fields: tierFields, rules: ADMIN_RULES },
    { name: "b2b_applications", fields: applicationFields, rules: APP_RULES },
    { name: "b2b_profiles", fields: profileFields, rules: PROFILE_RULES },
    { name: "b2b_product_prices", fields: priceFields, rules: ADMIN_RULES },
  ]

  for (const def of defs) {
    const piece = await createB2bCollection(pb, def.name, def.fields, def.rules)
    pieces.push(piece)
    if (piece.ok) {
      results[def.name] = piece.created ? "created" : "already exists"
      if (!piece.created) {
        try {
          await patchCollectionRules(pb, def.name, def.rules)
          results[`${def.name}_rules`] = "updated"
        } catch {
          results[`${def.name}_rules`] = "skip"
        }
      }
    } else {
      results[def.name] = `error: ${piece.error || "unknown"}`
    }
  }

  try {
    const tiers = await pb.collection("b2b_tiers").getList(1, 1)
    if (tiers.totalItems === 0) {
      const defaults = [
        { slug: "bronze", name: "Bronze", description: "Tier mitra pemula", sort_order: 1, is_active: true },
        { slug: "silver", name: "Silver", description: "Tier mitra menengah", sort_order: 2, is_active: true },
        { slug: "gold", name: "Gold", description: "Tier mitra prioritas", sort_order: 3, is_active: true },
      ]
      for (const t of defaults) {
        await pb.collection("b2b_tiers").create(t)
      }
      results.b2b_tiers_seed = "3 default tiers created"
    } else {
      results.b2b_tiers_seed = "skipped (has data)"
    }
  } catch (err) {
    results.b2b_tiers_seed = `error: ${err instanceof Error ? err.message : String(err)}`
  }

  results.products_fields = await ensureProductB2bFields(pb)

  const ok = pieces.every((p) => p.ok) && !results._error
  return { ok, results, pieces }
}
