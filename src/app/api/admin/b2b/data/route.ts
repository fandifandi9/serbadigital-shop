import { NextResponse } from "next/server"
import { verifyAdminBearer } from "@/lib/adminApiAuth"
import { B2B_COLLECTIONS, type B2bApplication, type B2bProfile, type B2bTier } from "@/lib/b2b"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"

export const runtime = "nodejs"

type PriceRow = { id?: string; product: string; tier: string; price: number; created?: string }

function byCreatedDesc<T extends { created?: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => String(b.created || "").localeCompare(String(a.created || "")))
}

function byApprovedDesc(items: Array<B2bProfile & { created?: string }>): B2bProfile[] {
  return [...items].sort((a, b) =>
    String(b.approved_at || b.created || "").localeCompare(String(a.approved_at || a.created || "")),
  )
}

export async function GET(req: Request) {
  const isAdmin = await verifyAdminBearer(req)
  if (!isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const pb = createServerPocketBase()
  if (!(await ensurePocketBaseAdmin(pb))) {
    return NextResponse.json(
      { error: "POCKETBASE_ADMIN_EMAIL / PASSWORD belum dikonfigurasi di server." },
      { status: 500 },
    )
  }

  try {
    const [applications, profiles, tiers, products, prices] = await Promise.all([
      pb.collection(B2B_COLLECTIONS.applications).getFullList<B2bApplication>({ expand: "user" }),
      pb.collection(B2B_COLLECTIONS.profiles).getFullList<B2bProfile>({ expand: "user" }),
      pb.collection(B2B_COLLECTIONS.tiers).getFullList<B2bTier>({ sort: "sort_order,name" }),
      pb.collection("products").getFullList<{
        id: string
        name_id?: string
        stock?: number
        b2b_stock_min?: number
        show_in_b2b_catalog?: boolean
      }>({
        filter: "is_active = true",
        sort: "name_id",
      }),
      pb.collection(B2B_COLLECTIONS.prices).getFullList<PriceRow>(),
    ])

    return NextResponse.json({
      applications: byCreatedDesc(applications),
      profiles: byApprovedDesc(profiles),
      tiers,
      products,
      prices: byCreatedDesc(prices),
    })
  } catch (err) {
    const status = (err as { status?: number })?.status
    if (status === 404) {
      return NextResponse.json({ error: "Koleksi B2B belum ada. Jalankan Setup koleksi B2B.", needsSetup: true }, { status: 404 })
    }
    console.error("[B2B Admin Data]", err)
    return NextResponse.json({ error: "Gagal memuat data B2B" }, { status: 500 })
  }
}
