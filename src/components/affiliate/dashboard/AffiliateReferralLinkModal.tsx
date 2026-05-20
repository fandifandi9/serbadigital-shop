"use client"

import { useEffect, useState } from "react"
import { Copy, Link2, X } from "lucide-react"
import { pbFile } from "@/lib/pbImage"
import {
  affiliateReferralUrl,
  formatCommissionLabel,
  type AffiliateCommissionRule,
  type CommissionType,
} from "@/lib/affiliate"
import { formatRp } from "@/lib/affiliateDashboardStats"

export type ReferralLinkModalData = {
  rule: AffiliateCommissionRule
  referralCode: string
}

type Props = {
  open: boolean
  data: ReferralLinkModalData | null
  en: boolean
  lang: "ID" | "EN"
  onClose: () => void
}

export default function AffiliateReferralLinkModal({ open, data, en, lang, onClose }: Props) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!open) return
    setCopied(false)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, onClose])

  if (!open || !data) return null

  const { rule, referralCode } = data
  const prod = rule.expand?.product
  const productId = rule.product || prod?.id || ""
  const name = prod?.name_id || prod?.name_en || (en ? "Product" : "Produk")
  const price = Number(prod?.price) || 0
  const commissionType = (rule.commission_type as CommissionType) || "percent"
  const commissionValue = Number(rule.commission_value) || 0
  const commissionLabel = formatCommissionLabel(commissionType, commissionValue, lang)
  const commissionRp =
    commissionType === "fixed" ? commissionValue : Math.round((price * commissionValue) / 100)
  const referralUrl = affiliateReferralUrl(referralCode, productId)
  const img =
    prod?.image?.[0] && prod.id ? pbFile("products", prod.id, prod.image[0]) : "/placeholder.png"

  const percentHint =
    commissionType === "percent" ? `${commissionValue}%` : formatRp(commissionRp)

  const copyLink = async () => {
    await navigator.clipboard.writeText(referralUrl)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="referral-link-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
          aria-label={en ? "Close" : "Tutup"}
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 text-gray-700">
          <Link2 className="h-5 w-5" />
        </div>

        <h2 id="referral-link-title" className="mt-4 text-xl font-bold text-gray-900">
          {en ? "Referral link ready!" : "Link Referral Siap!"}
        </h2>
        <p className="mt-2 text-sm text-gray-600">
          {en ? (
            <>
              Share this link to earn <strong>{percentHint}</strong> commission on every sale.
            </>
          ) : (
            <>
              Bagikan link ini untuk mendapatkan komisi <strong>{percentHint}</strong> setiap
              penjualan.
            </>
          )}
        </p>

        <div className="mt-5 flex gap-3 rounded-xl border border-gray-100 bg-gray-50 p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={img} alt="" className="h-14 w-14 shrink-0 rounded-lg object-cover" />
          <div className="min-w-0">
            <p className="font-semibold text-gray-900 line-clamp-2">{name}</p>
            <p className="mt-1 text-xs text-gray-500">
              {en ? "Commission per sale" : "Komisi per penjualan"}:{" "}
              <span className="font-semibold text-gray-800">{formatRp(commissionRp)}</span>
              <span className="text-gray-400"> · {commissionLabel}</span>
            </p>
          </div>
        </div>

        <div className="mt-5 flex gap-2">
          <input
            readOnly
            value={referralUrl}
            className="min-w-0 flex-1 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-xs text-gray-700 outline-none"
          />
          <button
            type="button"
            onClick={() => void copyLink()}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-gray-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-gray-800"
          >
            <Copy className="h-4 w-4" />
            {copied ? (en ? "Copied" : "Tersalin") : en ? "Copy" : "Salin"}
          </button>
        </div>
      </div>
    </div>
  )
}
