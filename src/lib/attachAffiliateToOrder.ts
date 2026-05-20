import { pocketBaseAuthorizationHeader } from "@/lib/pocketbase"

/** Lampirkan affiliate ke pesanan lewat API server (admin PB). */
export async function attachAffiliateToOrderViaApi(
  orderId: string,
  referralCode: string
): Promise<boolean> {
  const auth = pocketBaseAuthorizationHeader()
  if (!auth || !orderId?.trim() || !referralCode?.trim()) return false

  try {
    const res = await fetch(`/api/orders/${orderId}/attach-affiliate`, {
      method: "POST",
      headers: {
        Authorization: auth,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ref: referralCode.trim() }),
    })
    return res.ok
  } catch {
    return false
  }
}
