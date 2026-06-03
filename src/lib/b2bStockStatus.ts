export type B2bStockDisplay = "ready" | "contact_admin" | "empty"

/**
 * Stok siap jika qty >= batas minimal (b2b_stock_min di produk).
 * Di bawah batas → mitra harus hubungi admin.
 */
export function getB2bStockStatus(
  stock: number,
  minThreshold?: number | null,
): { status: B2bStockDisplay; labelId: string; labelEn: string } {
  const min = Math.max(0, Number(minThreshold) || 0)
  const qty = Math.max(0, Number(stock) || 0)

  if (qty <= 0) {
    return {
      status: "empty",
      labelId: "Kosong",
      labelEn: "Empty",
    }
  }

  if (min <= 0 || qty >= min) {
    return {
      status: "ready",
      labelId: "Ready",
      labelEn: "Ready",
    }
  }

  return {
    status: "contact_admin",
    labelId: "Hubungi admin",
    labelEn: "Contact admin",
  }
}
