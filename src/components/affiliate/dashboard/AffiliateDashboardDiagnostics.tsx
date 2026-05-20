"use client"

import type { AffiliateDashboardDiagnostics } from "@/lib/affiliateOrderFetch"
import { useAffiliateDashboard } from "./AffiliateDashboardContext"

export default function AffiliateDashboardDiagnostics() {
  const { en, diagnostics, loadError, referredOrderCount, pendingPaymentOrders } =
    useAffiliateDashboard()

  if (loadError) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
        {loadError}
      </div>
    )
  }

  if (!diagnostics) return null

  const showHint =
    diagnostics.totalReferredOrders === 0 &&
    diagnostics.clickRows > 0 &&
    referredOrderCount === 0

  if (!showHint && diagnostics.orderFetchErrors.length === 0 && referredOrderCount > 0) {
    return null
  }

  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
      {showHint ? (
        <p>
          {en
            ? "Clicks are recorded, but no orders are linked to your referral yet. Buyers must complete checkout with your ?ref= code (green banner). Orders also need affiliate_profile on the order in PocketBase."
            : "Klik tercatat, tetapi belum ada pesanan dengan referral Anda. Pembeli harus checkout dengan ?ref= (banner hijau). Di PocketBase, pesanan perlu field affiliate_profile atau affiliate_referral_code."}
        </p>
      ) : null}
      {pendingPaymentOrders > 0 && referredOrderCount === 0 ? (
        <p className={showHint ? "mt-2" : ""}>
          {en
            ? `${pendingPaymentOrders} order(s) awaiting payment — "Sold" counts only after payment_status = paid.`
            : `${pendingPaymentOrders} pesanan menunggu pembayaran — kolom Terjual naik setelah status paid.`}
        </p>
      ) : null}
      {diagnostics.orderFetchErrors.length > 0 ? (
        <p className="mt-2 text-xs opacity-90">
          {en ? "Order query notes: " : "Catatan query pesanan: "}
          {diagnostics.orderFetchErrors.join(" · ")}
        </p>
      ) : null}
      <p className="mt-2 text-xs text-amber-800">
        {en ? "Debug: " : "Debug: "}
        {diagnostics.totalReferredOrders} {en ? "referred orders" : "pesanan referral"},{" "}
        {diagnostics.paidOrders} paid, {diagnostics.ledgerRows}{" "}
        {en ? "commission rows" : "baris komisi"}, {diagnostics.clickRows}{" "}
        {en ? "clicks" : "klik"}.
      </p>
    </div>
  )
}
