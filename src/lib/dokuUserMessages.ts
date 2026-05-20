/**
 * Teks alert ketika `/api/payment/doku/checkout-url` gagal.
 * Redirect browser ke halaman DOKU hanya terjadi setelah API DOKU mengembalikan `payment.url` (HTTP 200).
 */
export function explainDokuCheckoutFailure(apiMessage?: string, httpStatus?: number): string {
  const raw = (apiMessage || "").trim()
  const headline =
    raw ||
    (httpStatus === 502
      ? "Server tidak mendapat URL halaman pembayaran dari DOKU (502)."
      : "Tidak bisa membuka halaman pembayaran DOKU.")

  const signatureIssue = /signature|invalid header/i.test(raw)
  const sandboxHint =
    signatureIssue || httpStatus === 502
      ? `\n\nIni biasanya bukan masalah "redirect", melainkan DOKU menolak permintaan server dulu (belum sampai URL bayar).\n\nYang sering salah:\n• Secret Key tidak sama dengan Shared Key di Dashboard DOKU (salin ulang, tanpa spasi ekstra).\n• Sandbox vs production: kunci SANDBOX hanya untuk api-sandbox — di Admin toko, matikan "Production" jika pakai sandbox.\n• Client ID dan Secret tertukar di PocketBase (Secret dipakai untuk HMAC).`
      : ""

  return headline + sandboxHint
}
