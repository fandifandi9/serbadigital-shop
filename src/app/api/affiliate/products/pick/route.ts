import { NextRequest, NextResponse } from "next/server"
import PocketBase from "pocketbase"
import { AFFILIATE_COLLECTIONS } from "@/lib/affiliate"
import {
  AFFILIATE_PICKS_COLLECTION,
  assertAffiliateProfileActive,
} from "@/lib/affiliateProductPicks"
import { createAffiliateProductPick, formatPocketBasePickError } from "@/lib/affiliatePickCreate"
import { createServerPocketBase, ensurePocketBaseAdmin, PB_URL_SERVER } from "@/lib/pocketbaseServer"

export const runtime = "nodejs"

function escapeFilterValue(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')
}

async function authUser(req: NextRequest) {
  const authHeader = req.headers.get("authorization") || ""
  const token = authHeader.replace(/^Bearer\s+/i, "").trim()
  if (!token) return null

  const userPb = new PocketBase(PB_URL_SERVER)
  userPb.authStore.save(token)
  try {
    await userPb.collection("users").authRefresh()
  } catch {
    return null
  }

  const userId = String(userPb.authStore.model?.id || "").trim()
  if (!userId) return null
  return { userPb, userId }
}

/** Affiliate mengambil produk untuk dipromosikan (harus sudah dipublikasikan admin). */
export async function POST(req: NextRequest) {
  try {
    const session = await authUser(req)
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const body = (await req.json()) as { productId?: string }
    const productId = String(body.productId || "").trim()
    if (!productId) {
      return NextResponse.json({ error: "productId wajib" }, { status: 400 })
    }

    const profile = await assertAffiliateProfileActive(session.userPb, session.userId)
    if (!profile?.id) {
      return NextResponse.json({ error: "Profil affiliate tidak aktif" }, { status: 403 })
    }

    const ruleList = await session.userPb
      .collection(AFFILIATE_COLLECTIONS.rules)
      .getList(1, 1, {
        filter: `product = "${escapeFilterValue(productId)}" && is_active = true`,
        expand: "product",
      })
      .catch(() => ({ items: [] as { id: string; expand?: unknown }[] }))

    if (!ruleList.items.length) {
      return NextResponse.json(
        { error: "Produk belum dipublikasikan admin ke program affiliate" },
        { status: 400 }
      )
    }

    const existing = await session.userPb
      .collection(AFFILIATE_PICKS_COLLECTION)
      .getList(1, 1, {
        filter: `affiliate = "${escapeFilterValue(profile.id)}" && product = "${escapeFilterValue(productId)}"`,
      })
      .catch(() => ({ items: [] as { id: string }[] }))

    if (existing.items.length) {
      return NextResponse.json({ ok: true, already: true, productId })
    }

    try {
      await createAffiliateProductPick(session.userPb, profile.id, productId)
    } catch (userErr) {
      const adminPb = createServerPocketBase()
      if (!(await ensurePocketBaseAdmin(adminPb))) {
        return NextResponse.json(
          {
            error: formatPocketBasePickError(userErr),
            hint:
              "Periksa koleksi affiliate_product_picks: field affiliate (→ affiliate_profiles) dan product (→ products), lalu API rule Create untuk affiliate.",
          },
          { status: 400 }
        )
      }
      try {
        await createAffiliateProductPick(adminPb, profile.id, productId)
      } catch (adminErr) {
        console.error("AFFILIATE PICK POST:", adminErr)
        return NextResponse.json(
          {
            error: formatPocketBasePickError(adminErr),
            hint:
              'Di PocketBase, buat field "affiliate" (relation affiliate_profiles) dan "product" (relation products, max 1).',
          },
          { status: 400 }
        )
      }
    }

    return NextResponse.json({ ok: true, productId })
  } catch (err) {
    console.error("AFFILIATE PICK POST:", err)
    return NextResponse.json({ error: "Gagal mengambil produk" }, { status: 500 })
  }
}

/** Affiliate berhenti mempromosikan produk. */
export async function DELETE(req: NextRequest) {
  try {
    const session = await authUser(req)
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const body = (await req.json()) as { productId?: string }
    const productId = String(body.productId || "").trim()
    if (!productId) {
      return NextResponse.json({ error: "productId wajib" }, { status: 400 })
    }

    const profile = await assertAffiliateProfileActive(session.userPb, session.userId)
    if (!profile?.id) {
      return NextResponse.json({ error: "Profil affiliate tidak aktif" }, { status: 403 })
    }

    let rows: { id: string }[] = []
    try {
      rows = await session.userPb.collection(AFFILIATE_PICKS_COLLECTION).getFullList<{ id: string }>({
        filter: `affiliate = "${escapeFilterValue(profile.id)}" && product = "${escapeFilterValue(productId)}"`,
      })
    } catch {
      const adminPb = createServerPocketBase()
      if (await ensurePocketBaseAdmin(adminPb)) {
        rows = await adminPb.collection(AFFILIATE_PICKS_COLLECTION).getFullList<{ id: string }>({
          filter: `affiliate = "${escapeFilterValue(profile.id)}" && product = "${escapeFilterValue(productId)}"`,
        })
      }
    }

    const adminPb = createServerPocketBase()
    const pb =
      rows.length || !(await ensurePocketBaseAdmin(adminPb)) ? session.userPb : adminPb

    for (const row of rows) {
      try {
        await pb.collection(AFFILIATE_PICKS_COLLECTION).delete(row.id)
      } catch {
        if (adminPb.authStore.isValid) {
          await adminPb.collection(AFFILIATE_PICKS_COLLECTION).delete(row.id)
        }
      }
    }

    return NextResponse.json({ ok: true, removed: rows.length })
  } catch (err) {
    console.error("AFFILIATE PICK DELETE:", err)
    return NextResponse.json({ error: "Gagal melepas produk" }, { status: 500 })
  }
}
