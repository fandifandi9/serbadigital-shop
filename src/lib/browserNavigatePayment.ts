/** Pindah ke halaman pembayaran mitra (DOKU, dll.). */
export function navigateToExternalPaymentUrl(url: string): void {
  const u = String(url || "").trim()
  if (!/^https?:\/\//i.test(u)) {
    console.error("navigateToExternalPaymentUrl: URL tidak valid", u)
    return
  }
  try {
    window.location.assign(u)
  } catch {
    window.location.href = u
  }
}
