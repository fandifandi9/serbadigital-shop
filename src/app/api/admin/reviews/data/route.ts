import { NextResponse } from "next/server"
import { enrichReviewsForAdmin, type ReviewRow } from "@/lib/adminReviewEnrichment"
import { verifyAdminBearer } from "@/lib/adminApiAuth"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"

export const runtime = "nodejs"

export async function GET(req: Request) {
  try {
    if (!(await verifyAdminBearer(req))) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const pb = createServerPocketBase()
    if (!(await ensurePocketBaseAdmin(pb))) {
      return NextResponse.json({ error: "PocketBase admin tidak dikonfigurasi" }, { status: 500 })
    }

    const rows = await pb.collection("reviews").getFullList<ReviewRow>({
      sort: "-created",
    })

    const reviews = await enrichReviewsForAdmin(pb, rows || [])
    return NextResponse.json({ reviews })
  } catch (err) {
    console.error("[AdminReviewsData]", err)
    return NextResponse.json({ error: "Gagal memuat ulasan" }, { status: 500 })
  }
}
