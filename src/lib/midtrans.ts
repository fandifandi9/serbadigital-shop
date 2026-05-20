import crypto from "crypto"

export function midtransSnapTransactionUrl(isProduction: boolean): string {
  return isProduction
    ? "https://app.midtrans.com/snap/v1/transactions"
    : "https://app.sandbox.midtrans.com/snap/v1/transactions"
}

/** Verifikasi signature notifikasi HTTPS Midtrans. */
export function midtransVerifyNotificationSignature(params: {
  orderId: string
  statusCode: string
  grossAmount: string
  serverKey: string
  signatureKey: string
}): boolean {
  const { orderId, statusCode, grossAmount, serverKey, signatureKey } = params
  const input = `${orderId}${statusCode}${grossAmount}${serverKey}`
  const hash = crypto.createHash("sha512").update(input).digest("hex")
  return hash === signatureKey
}

export async function midtransCreateSnapToken(
  isProduction: boolean,
  serverKey: string,
  body: Record<string, unknown>
): Promise<string> {
  const url = midtransSnapTransactionUrl(isProduction)
  const auth = Buffer.from(`${serverKey}:`).toString("base64")
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Basic ${auth}`,
    },
    body: JSON.stringify(body),
  })
  const data = (await res.json().catch(() => ({}))) as {
    token?: string
    error_messages?: string[]
    message?: string
  }
  if (!res.ok) {
    const msg =
      (Array.isArray(data.error_messages) && data.error_messages.join("; ")) ||
      data.message ||
      `Midtrans HTTP ${res.status}`
    throw new Error(msg)
  }
  if (!data.token) {
    throw new Error("Midtrans tidak mengembalikan token")
  }
  return data.token
}
