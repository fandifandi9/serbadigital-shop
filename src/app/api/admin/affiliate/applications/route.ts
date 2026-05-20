import { NextResponse } from "next/server"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"
import { verifyAdminBearer } from "@/lib/adminApiAuth"
import { AFFILIATE_COLLECTIONS } from "@/lib/affiliate"
import { approveAffiliateApplication } from "@/lib/affiliateApprove"
import { buildApplicationCreatePayload } from "@/lib/affiliateApplicationPayload"
import type { AffiliateApplyFormValues } from "@/components/affiliate/AffiliateApplyForm"
export const runtime = "nodejs"

export async function POST(req: Request) {
  try {
    const isAdmin = await verifyAdminBearer(req)
    if (!isAdmin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = (await req.json()) as {
      userId?: string
      autoApprove?: boolean
      values?: AffiliateApplyFormValues
    }

    const userId = String(body.userId || "").trim()
    const values = body.values
    if (
      !userId ||
      !values?.fullName?.trim() ||
      !values.phone?.trim() ||
      !values.bankName?.trim() ||
      !values.bankAccountNumber?.trim() ||
      !values.bankAccountHolder?.trim()
    ) {
      return NextResponse.json({ error: "Data tidak lengkap (termasuk rekening bank)" }, { status: 400 })
    }

    const pb = createServerPocketBase()
    const ok = await ensurePocketBaseAdmin(pb)
    if (!ok) {
      return NextResponse.json({ error: "PocketBase admin tidak dikonfigurasi" }, { status: 500 })
    }

    const payload = buildApplicationCreatePayload(userId, values)
    const created = await pb.collection(AFFILIATE_COLLECTIONS.applications).create(payload)

    if (body.autoApprove) {
      const termsList = await pb
        .collection(AFFILIATE_COLLECTIONS.payoutTerms)
        .getList(1, 1, { filter: "is_current = true", sort: "-version" })
        .catch(() => ({ items: [] }))
      await approveAffiliateApplication(pb, { ...created, user: userId }, termsList.items[0] ?? null)
    }

    return NextResponse.json({ ok: true, id: created.id })
  } catch (err) {
    console.error("ADMIN AFFILIATE APPLICATION:", err)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
