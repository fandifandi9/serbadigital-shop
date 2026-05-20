/**
 * Pesanan pembayaran gateway (Midtrans/DOKU).
 * Di PocketBase select `payment_method` sering hanya `manual` | `transfer`;
 * gateway disimpan sebagai `payment_method: "transfer"` + `payment_mode: "gateway"`.
 * Nilai legacy `payment_method: "gateway"` tetap didukung.
 */
export function isOrderGatewayCheckout(order: unknown): boolean {
  const o = order as { payment_method?: unknown; payment_mode?: unknown }
  const method = String(o.payment_method ?? "").toLowerCase()
  if (method === "gateway") return true
  const mode = String(o.payment_mode ?? "").toLowerCase()
  return mode === "gateway"
}
