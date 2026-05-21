import { pocketBaseAuthorizationHeader } from "@/lib/pocketbase"
import type { StockReservationLine } from "@/lib/stockReservation"

export async function reserveStockForOrder(
  orderId: string,
  items: StockReservationLine[],
): Promise<{ expiresAt: string }> {
  const auth = pocketBaseAuthorizationHeader()
  const res = await fetch("/api/stock/reserve", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(auth ? { Authorization: auth } : {}),
    },
    body: JSON.stringify({ orderId, items }),
  })
  const data = (await res.json().catch(() => ({}))) as { error?: string; expiresAt?: string }
  if (!res.ok) {
    throw new Error(data.error || "Gagal reservasi stok")
  }
  return { expiresAt: String(data.expiresAt || "") }
}

/** Batalkan pesanan + lepas reservasi jika reservasi gagal setelah order terbuat. */
export async function rollbackOrderAfterReserveFailure(orderId: string): Promise<void> {
  const auth = pocketBaseAuthorizationHeader()
  await fetch("/api/stock/reserve-rollback", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(auth ? { Authorization: auth } : {}),
    },
    body: JSON.stringify({ orderId }),
  }).catch(() => null)
}
