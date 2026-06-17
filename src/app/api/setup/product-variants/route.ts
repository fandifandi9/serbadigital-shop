import { NextResponse } from "next/server"
import { ensureComparePriceVarianField } from "@/lib/productVariantsSetup"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"

/** Tambah field compare_price_varian di product_variants (idempotent). */
export async function POST() {
  const pb = createServerPocketBase()
  if (!(await ensurePocketBaseAdmin(pb))) {
    return NextResponse.json({ error: "Admin auth failed" }, { status: 500 })
  }

  const result = await ensureComparePriceVarianField(pb)
  const ok = !result.startsWith("error:")
  return NextResponse.json({
    ok,
    results: { product_variants: result },
  })
}

export async function GET() {
  const pb = createServerPocketBase()
  if (!(await ensurePocketBaseAdmin(pb))) {
    return NextResponse.json({ ready: false, error: "Admin auth failed" }, { status: 500 })
  }

  const { hasComparePriceVarianField } = await import("@/lib/productVariantsSetup")
  const ready = await hasComparePriceVarianField(pb)
  return NextResponse.json({ ready, field: "compare_price_varian" })
}
