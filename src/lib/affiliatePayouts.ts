import type PocketBase from "pocketbase"
import type { AffiliateCommissionLedger } from "@/lib/affiliate"
import { AFFILIATE_COLLECTIONS } from "@/lib/affiliate"
import type { CommissionLedgerRow } from "@/lib/affiliateCommissions"

export const AFFILIATE_PAYOUTS_COLLECTION = "affiliate_payouts"

export type AffiliatePayout = {
  id: string
  affiliate?: string
  amount?: number
  commission_count?: number
  paid_at?: string
  note?: string
  status?: "completed" | "processing"
  created?: string
}

function escapeFilterValue(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')
}

export async function fetchAffiliatePayouts(
  pb: PocketBase,
  affiliateProfileId: string
): Promise<AffiliatePayout[]> {
  try {
    return await pb.collection(AFFILIATE_PAYOUTS_COLLECTION).getFullList<AffiliatePayout>({
      filter: `affiliate = "${escapeFilterValue(affiliateProfileId)}"`,
      sort: "-paid_at,-created",
    })
  } catch {
    return []
  }
}

/** Admin: catat batch pencairan + tandai baris ledger paid. */
export async function recordAffiliatePayoutBatch(
  pb: PocketBase,
  input: {
    affiliateProfileId: string
    rows: CommissionLedgerRow[]
    note?: string
  }
): Promise<AffiliatePayout> {
  const confirmed = input.rows.filter((r) => (r.status || "pending") === "confirmed")
  const total = confirmed.reduce((a, r) => a + (Number(r.commission_amount) || 0), 0)
  const paidAt = new Date().toISOString()

  const payout = await pb.collection(AFFILIATE_PAYOUTS_COLLECTION).create<AffiliatePayout>({
    affiliate: input.affiliateProfileId,
    amount: total,
    commission_count: confirmed.length,
    paid_at: paidAt,
    status: "completed",
    ...(input.note?.trim() ? { note: input.note.trim() } : {}),
  })

  for (const row of confirmed) {
    await pb.collection(AFFILIATE_COLLECTIONS.ledger).update(row.id, {
      status: "paid",
      paid_at: paidAt,
    })
  }

  return payout
}

export type PayoutTimelineItem = {
  id: string
  date: string
  amount: number
  commissionCount: number
  note?: string
  source: "batch" | "ledger"
}

/** Gabungkan batch pencairan admin + baris paid tanpa batch (legacy). */
export function buildPayoutTimeline(
  payouts: AffiliatePayout[],
  ledger: AffiliateCommissionLedger[]
): PayoutTimelineItem[] {
  const items: PayoutTimelineItem[] = payouts.map((p) => ({
    id: p.id,
    date: p.paid_at || p.created || "",
    amount: Number(p.amount) || 0,
    commissionCount: Number(p.commission_count) || 0,
    note: p.note,
    source: "batch" as const,
  }))

  const paidRows = ledger.filter((r) => r.status === "paid" && !String(r.id).startsWith("preview-"))
  const legacyByDate = new Map<string, { amount: number; count: number }>()
  for (const row of paidRows) {
    const paidAt = (row as AffiliateCommissionLedger & { paid_at?: string }).paid_at || row.created || ""
    const day = paidAt.slice(0, 10)
    if (!day) continue
    const cur = legacyByDate.get(day) || { amount: 0, count: 0 }
    cur.amount += Number(row.commission_amount) || 0
    cur.count += 1
    legacyByDate.set(day, cur)
  }

  if (payouts.length === 0) {
    for (const [day, v] of legacyByDate) {
      items.push({
        id: `legacy-${day}`,
        date: day,
        amount: v.amount,
        commissionCount: v.count,
        source: "ledger",
      })
    }
  }

  return items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
}
