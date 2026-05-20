/**
 * Teks bantu saat Snap token / API Midtrans gagal (500 dari route kita).
 */
export function explainMidtransSnapFailure(apiMessage?: string): string {
  const raw = (apiMessage || "").trim()
  const base = raw || "Gagal membuat token pembayaran Midtrans."

  const lower = raw.toLowerCase()
  const hints: string[] = []

  if (lower.includes("unauthorized") || lower.includes("access denied") || lower.includes("401")) {
    hints.push(
      "Server Key / Client Key tidak cocok dengan lingkungan (sandbox vs production), atau salah salin. Cek Dashboard Midtrans → Settings → Access keys."
    )
  }
  if (lower.includes("not found") || lower.includes("404")) {
    hints.push("Pastikan URL Midtrans (sandbox/production) sesuai opsi Production di Admin pembayaran.")
  }

  hints.push(
    "Midtrans Snap = popup di situs Anda (bukan redirect tab). DOKU = redirect ke halaman pembayaran DOKU."
  )

  hints.push(
    "Route Snap butuh login superuser PocketBase di server: isi POCKETBASE_ADMIN_EMAIL dan POCKETBASE_ADMIN_PASSWORD di file .env lokal (folder project), lalu restart npm run dev."
  )

  return [base, ...hints.map((h) => `\n\n• ${h}`)].join("")
}
