/** Kapan user ingin membayar setelah pesanan dibuat. */
export type CheckoutPayTiming = "now" | "later"

/** URL halaman pesanan setelah checkout — bayar sekarang membuka langkah pembayaran. */
export function postCheckoutOrderPath(orderId: string, payTiming: CheckoutPayTiming): string {
  const id = String(orderId || "").trim()
  const base = `/orders/${encodeURIComponent(id)}`
  if (payTiming === "later") {
    return `${base}?created=1`
  }
  return `${base}?bayar=1`
}
