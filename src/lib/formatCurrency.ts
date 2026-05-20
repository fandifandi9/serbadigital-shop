/** Format rupiah Indonesia: positif `Rp 10.000`, negatif `Rp -10.000` (bukan `- Rp 10.000`). */
export function formatCurrencyId(value?: number | null): string {
  const n = Number(value)
  if (!Number.isFinite(n)) return "Rp 0"
  const absStr = Math.abs(n).toLocaleString("id-ID")
  if (n < 0) return `Rp -${absStr}`
  return `Rp ${absStr}`
}
