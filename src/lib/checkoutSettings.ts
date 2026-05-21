/** Field pembayaran yang boleh dibaca checkout (tanpa kunci gateway). */
export type CheckoutSettings = {
  payment_mode: "manual" | "gateway"
  bank_name: string
  account_number: string
  account_holder: string
  gateway_provider: string
}

export async function fetchCheckoutSettings(): Promise<CheckoutSettings | null> {
  try {
    const res = await fetch("/api/checkout-settings", { cache: "no-store" })
    if (!res.ok) return null
    const data = (await res.json()) as Partial<CheckoutSettings> & { error?: string }
    const mode = String(data.payment_mode || "").toLowerCase()
    if (mode !== "manual" && mode !== "gateway") return null
    return {
      payment_mode: mode,
      bank_name: String(data.bank_name || "").trim(),
      account_number: String(data.account_number || "").trim(),
      account_holder: String(data.account_holder || "").trim(),
      gateway_provider: String(data.gateway_provider || "midtrans").trim().toLowerCase(),
    }
  } catch {
    return null
  }
}
