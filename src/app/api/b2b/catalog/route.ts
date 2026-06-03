import { NextResponse } from "next/server"
import { B2B_COLLECTIONS } from "@/lib/b2b"
import { getB2bStockStatus } from "@/lib/b2bStockStatus"
import { b2bSessionErrorResponse, resolveB2bApiSession } from "@/lib/b2bApiAuth"

export const runtime = "nodejs"

export async function GET(req: Request) {
  try {
    const resolved = await resolveB2bApiSession(req)
    if (!resolved.ok) {
      return b2bSessionErrorResponse(resolved)
    }

    const { userId, adminPb } = resolved.session

    const profiles = await adminPb.collection(B2B_COLLECTIONS.profiles).getList(1, 1, {
      filter: `user = "${userId}" && status = "active"`,
    })
    const profile = profiles.items[0] as unknown as {
      id: string
      tier: string
      company_name?: string
    } | undefined

    if (!profile) {
      return NextResponse.json({ error: "B2B profile not active" }, { status: 403 })
    }

    const tierId = profile.tier
    let tierInfo: { id: string; name: string; slug: string } | null = null
    try {
      const tier = await adminPb.collection(B2B_COLLECTIONS.tiers).getOne<{ name: string; slug: string }>(tierId)
      tierInfo = { id: tierId, name: tier.name, slug: tier.slug }
    } catch {
      tierInfo = { id: tierId, name: tierId, slug: tierId }
    }

    const [prices, products] = await Promise.all([
      adminPb.collection(B2B_COLLECTIONS.prices).getFullList<{
        id: string
        product: string
        price: number
        is_active?: boolean
      }>({
        filter: `tier = "${tierId}" && is_active != false`,
      }),
      adminPb.collection("products").getFullList<{
        id: string
        name_id?: string
        name_en?: string
        image?: string[]
        stock?: number
        b2b_stock_min?: number
        show_in_b2b_catalog?: boolean
        sku?: string
        is_active?: boolean
      }>({
        filter: "is_active = true",
        sort: "name_id",
      }),
    ])

    const priceByProduct = new Map(prices.map((p) => [p.product, Number(p.price) || 0]))

    const items = products
      .filter((p) => {
        if (p.show_in_b2b_catalog === false) return false
        return priceByProduct.has(p.id)
      })
      .map((p) => {
        const stockStatus = getB2bStockStatus(Number(p.stock) || 0, p.b2b_stock_min)
        return {
          id: p.id,
          name_id: p.name_id,
          name_en: p.name_en,
          image: p.image,
          sku: p.sku,
          b2b_price: priceByProduct.get(p.id) ?? 0,
          stock_qty: Number(p.stock) || 0,
          b2b_stock_min: Number(p.b2b_stock_min) || 0,
          stock_status: stockStatus.status,
          stock_label_id: stockStatus.labelId,
          stock_label_en: stockStatus.labelEn,
        }
      })

    return NextResponse.json({
      tier: tierInfo,
      company_name: profile.company_name,
      items,
    })
  } catch (err) {
    console.error("[B2B Catalog]", err)
    return NextResponse.json({ error: "Internal error" }, { status: 500 })
  }
}
