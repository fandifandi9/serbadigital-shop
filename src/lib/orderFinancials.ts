/** Nominal akhir untuk pembayaran gateway / webhook — beberapa skema PB memakai `grand_total` bukan `total`. */
export function resolveOrderPayableAmount(order: { total?: unknown; grand_total?: unknown }): number {
  const t = Math.round(Number(order.total) || 0)
  if (t > 0) return t
  return Math.round(Number(order.grand_total) || 0)
}

/** Potongan field order untuk breakdown subtotal / voucher (storefront & admin). */
export type OrderFinancialsPartial = {
  subtotal?: number
  total?: number
  grand_total?: number
  shipping_cost?: number
  unique_code?: number
  voucher_product_discount?: number
  voucher_shipping_discount?: number
  voucher_codes?: string
  voucher_code?: string
  voucher_title?: string
  voucher_type?: string
  voucher_discount?: number
}

export function sumItemsLineSubtotal(items: { price?: number; quantity?: number }[]): number {
  return items.reduce((acc, it) => acc + Math.max(0, Number(it.price) || 0) * Math.max(1, Number(it.quantity) || 1), 0)
}

/**
 * Subtotal barang sebelum voucher: nilai PB jika ada & >0,
 * atau jumlah line item, atau perkiraan balik dari total + ongkir + voucher.
 */
export function resolveOrderSubtotalBarang(order: OrderFinancialsPartial, lineItemsSum: number): number {
  const pbVal = Number(order.subtotal)
  if (Number.isFinite(pbVal) && pbVal > 0) return pbVal
  if (lineItemsSum > 0) return lineItemsSum
  const total = Number(order.total) || 0
  const ship = Number(order.shipping_cost) || 0
  const uniq = Number(order.unique_code) || 0
  const dProd = Math.max(0, Number(order.voucher_product_discount) || 0)
  const dShip = Math.max(0, Number(order.voucher_shipping_discount) || 0)
  const derived = total - uniq - ship + dShip + dProd
  return derived > 0 ? derived : 0
}

export function shippingBreakdown(order: OrderFinancialsPartial): { gross: number; subsidy: number; net: number } {
  const gross = Number(order.shipping_cost) || 0
  const subsidy = Math.max(0, Number(order.voucher_shipping_discount) || 0)
  return { gross, subsidy, net: Math.max(0, gross - subsidy) }
}

/** Label manfaat dari segmen voucher_type seperti "price:percent" / "shipping:nominal". */
export function voucherBenefitLabel(typeEntry: string): string {
  const scope = typeEntry.split(":")[0]?.toLowerCase().trim()
  return scope === "shipping" ? "Subsidi ongkir" : "Diskon barang"
}

export type VoucherUsageRow = { code: string; title: string; benefitLabel: string }

/** Meratakan kode voucher ke judul & tipe (urutan sama seperti saat checkout). */
export function parseVoucherUsageRows(order: OrderFinancialsPartial): VoucherUsageRow[] {
  const rawCodes = String(order.voucher_codes || order.voucher_code || "").trim()
  const codes =
    rawCodes.length > 0
      ? [...new Set(rawCodes.split(",").map((c) => c.trim()).filter(Boolean))]
      : []

  const rawTitles = String(order.voucher_title || "").trim()
  const titles = rawTitles.length > 0 ? rawTitles.split(/\s\+\s/).map((t) => t.trim()).filter(Boolean) : []

  const rawTypes = String(order.voucher_type || "").trim()
  const types = rawTypes.length > 0 ? rawTypes.split(",").map((t) => t.trim()).filter(Boolean) : []

  const dProd = Math.max(0, Number(order.voucher_product_discount) || 0)
  const dShip = Math.max(0, Number(order.voucher_shipping_discount) || 0)
  const dTotal = Math.max(0, Number(order.voucher_discount) || 0)

  if (codes.length === 0 && titles.length === 0 && types.length === 0) {
    if (dProd > 0 || dShip > 0 || dTotal > 0) {
      return [{ code: "—", title: "Potongan tersimpan tanpa detail kode (pesanan lama).", benefitLabel: "Voucher" }]
    }
    return []
  }

  const n = Math.max(codes.length, titles.length, types.length)
  const rows: VoucherUsageRow[] = []
  for (let i = 0; i < n; i++) {
    const code = codes[i]?.trim() || "—"
    const title = titles[i] || ""
    const typeEntry = types[i] || types[0] || "price:nominal"
    rows.push({
      code: code.length > 0 ? code : "—",
      title,
      benefitLabel: voucherBenefitLabel(typeEntry),
    })
  }
  return rows
}

export function hasVoucherDiscounts(order: OrderFinancialsPartial): boolean {
  const dProd = Math.max(0, Number(order.voucher_product_discount) || 0)
  const dShip = Math.max(0, Number(order.voucher_shipping_discount) || 0)
  const totalDisc = Math.max(0, Number(order.voucher_discount) || 0)
  const rows = parseVoucherUsageRows(order)
  return dProd > 0 || dShip > 0 || totalDisc > 0 || rows.length > 0
}
