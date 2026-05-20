import { NextResponse } from "next/server"
import PocketBase from "pocketbase"
import type { AffiliateCommissionLedger, AffiliateCommissionRule, AffiliateProfile } from "@/lib/affiliate"
import { AFFILIATE_COLLECTIONS } from "@/lib/affiliate"
import { fetchAffiliateClickStats } from "@/lib/affiliateClicks"
import { fetchAffiliatePayouts } from "@/lib/affiliatePayouts"
import {
  fetchReferredOrdersForAffiliate,
  isReferredOrderPaid,
  type AffiliateDashboardDiagnostics,
} from "@/lib/affiliateOrderFetch"
import { summarizeReferredOrders } from "@/lib/affiliateReferredSales"
import { tryRecordAffiliateCommissionsForOrder } from "@/lib/affiliateCommissions"
import { fetchAffiliatePickedProductIds } from "@/lib/affiliateProductPicks"
import { createServerPocketBase, ensurePocketBaseAdmin, PB_URL_SERVER } from "@/lib/pocketbaseServer"

export const runtime = "nodejs"

function escapeFilterValue(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')
}

async function fetchCommissionLedger(
  adminPb: ReturnType<typeof createServerPocketBase>,
  profileId: string
): Promise<AffiliateCommissionLedger[]> {
  const pid = escapeFilterValue(profileId)
  return adminPb
    .collection(AFFILIATE_COLLECTIONS.ledger)
    .getFullList<AffiliateCommissionLedger>({
      filter: `affiliate = "${pid}"`,
      sort: "-created",
      expand: "product,order",
    })
    .catch(() => [] as AffiliateCommissionLedger[])
}

export async function GET(req: Request) {
  try {
    const authHeader = req.headers.get("authorization") || ""
    const token = authHeader.replace(/^Bearer\s+/i, "").trim()
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const userPb = new PocketBase(PB_URL_SERVER)
    userPb.authStore.save(token)
    await userPb.collection("users").authRefresh()

    const userId = String(userPb.authStore.model?.id || "").trim()
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const profList = await userPb
      .collection(AFFILIATE_COLLECTIONS.profiles)
      .getList<AffiliateProfile>(1, 1, { filter: `user = "${escapeFilterValue(userId)}"` })
    const profile = profList.items[0]
    if (!profile?.id || profile.status !== "active") {
      return NextResponse.json({ error: "Profil affiliate tidak aktif" }, { status: 403 })
    }

    const adminPb = createServerPocketBase()
    const ok = await ensurePocketBaseAdmin(adminPb)
    if (!ok) {
      return NextResponse.json({ error: "PocketBase admin tidak dikonfigurasi" }, { status: 500 })
    }

    const profileId = profile.id
    const code = String(profile.referral_code || "").trim()

    const rules = await adminPb
      .collection(AFFILIATE_COLLECTIONS.rules)
      .getFullList<AffiliateCommissionRule>({
        filter: "is_active = true",
        expand: "product",
      })
      .catch(() => [] as AffiliateCommissionRule[])

    const [clickStats, orderFetch, payouts] = await Promise.all([
      fetchAffiliateClickStats(adminPb, profileId).catch(() => ({
        totalClicks: 0,
        byProduct: {} as Record<string, number>,
      })),
      fetchReferredOrdersForAffiliate(adminPb, profileId, code),
      fetchAffiliatePayouts(adminPb, profileId).catch(() => []),
    ])

    const referredOrders = orderFetch.orders

    for (const order of referredOrders.filter((o) => isReferredOrderPaid(o))) {
      await tryRecordAffiliateCommissionsForOrder(adminPb, order.id, "dashboard-sync")
    }

    const [commissionLedger, pickedProductIds] = await Promise.all([
      fetchCommissionLedger(adminPb, profileId),
      fetchAffiliatePickedProductIds(profileId, adminPb),
    ])
    const summary = summarizeReferredOrders(referredOrders, rules)

    const diagnostics: AffiliateDashboardDiagnostics = {
      profileId,
      referralCode: code,
      totalReferredOrders: referredOrders.length,
      paidOrders: referredOrders.filter((o) => isReferredOrderPaid(o)).length,
      pendingPaymentOrders: summary.pendingPaymentCount,
      ledgerRows: commissionLedger.length,
      clickRows: clickStats.totalClicks,
      orderFetchErrors: orderFetch.errors,
    }

    return NextResponse.json({
      ok: true,
      ledger: commissionLedger,
      pickedProductIds,
      clicks: clickStats,
      referredOrders,
      referredSummary: summary,
      payouts,
      diagnostics,
    })
  } catch (err) {
    console.error("AFFILIATE DASHBOARD API:", err)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
