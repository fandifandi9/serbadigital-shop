export type VariantPriceRow = {
  price_varian?: number | null
  compare_price_varian?: number | null
}

/** Harga coret varian; fallback ke compare_price produk jika field varian kosong/0. */
export function variantComparePrice(
  variant: VariantPriceRow,
  productCompare = 0,
): number {
  const raw = variant.compare_price_varian
  if (raw !== undefined && raw !== null && String(raw).trim() !== "" && !Number.isNaN(Number(raw))) {
    const n = Math.max(0, Number(raw))
    if (n > 0) return n
  }
  return Math.max(0, Number(productCompare) || 0)
}

export function variantHasDiscount(
  variant: VariantPriceRow,
  productCompare = 0,
): boolean {
  const price = Math.max(0, Number(variant.price_varian) || 0)
  const compare = variantComparePrice(variant, productCompare)
  return compare > price && price > 0
}
