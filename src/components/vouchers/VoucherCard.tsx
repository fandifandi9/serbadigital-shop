"use client"

import Link from "next/link"
import { Check, Copy, Sparkles, TicketPercent, Truck } from "lucide-react"
import { useState } from "react"
import {
  benefitScopeOf,
  formatVoucherDiscountLabel,
  formatVoucherEndsAt,
  formatVoucherMinSpend,
  formatVoucherQuotaLabel,
  formatVoucherStartsAt,
  isVoucherStarted,
  themeForVoucher,
  type VoucherRecord,
} from "@/lib/vouchers"
import { copyVoucherCode } from "./copyVoucherCode"

type VoucherCardProps = {
  voucher: VoucherRecord
  index?: number
  lang: "EN" | "ID"
  variant?: "card" | "compact"
  showDetailLink?: boolean
  upcoming?: boolean
}

export default function VoucherCard({
  voucher,
  index = 0,
  lang,
  variant = "card",
  showDetailLink = true,
  upcoming = false,
}: VoucherCardProps) {
  const [copied, setCopied] = useState(false)
  const theme = themeForVoucher(voucher, index)
  const isShipping = benefitScopeOf(voucher) === "shipping"
  const code = String(voucher.code || "").trim().toUpperCase()
  const discountLabel = formatVoucherDiscountLabel(voucher, lang)
  const minSpend = formatVoucherMinSpend(voucher, lang)
  const quotaLabel = formatVoucherQuotaLabel(voucher, lang)
  const timeLabel = upcoming
    ? formatVoucherStartsAt(voucher, lang)
    : formatVoucherEndsAt(voucher, lang)

  const onCopy = async () => {
    const ok = await copyVoucherCode(code)
    if (!ok) return
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2000)
  }

  if (variant === "compact") {
    return (
      <div
        className={`relative overflow-hidden rounded-xl bg-gradient-to-br ${theme.shell} p-3 text-white shadow-lg ${theme.glow}`}
      >
        <div className="pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full bg-white/15 blur-2xl" />
        <div className="relative flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-widest text-white/70">
              {isShipping ? (lang === "EN" ? "Shipping" : "Ongkir") : lang === "EN" ? "Discount" : "Diskon"}
            </p>
            <p className="mt-0.5 truncate text-sm font-bold">{discountLabel}</p>
            <p className="mt-1 font-mono text-xs font-semibold tracking-wider">{code || "—"}</p>
          </div>
          <button
            type="button"
            onClick={() => void onCopy()}
            className="shrink-0 rounded-lg bg-white/20 p-2 backdrop-blur-sm transition hover:bg-white/30"
            aria-label={lang === "EN" ? "Copy code" : "Salin kode"}
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          </button>
        </div>
      </div>
    )
  }

  return (
    <article
      className={`group relative flex h-full min-w-[280px] max-w-[320px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br ${theme.shell} p-[1px] shadow-xl ${theme.glow} transition duration-300 hover:-translate-y-1 hover:shadow-2xl sm:min-w-[300px]`}
    >
      <div className="relative flex h-full flex-col rounded-[15px] bg-slate-950/20 p-4 backdrop-blur-[2px]">
        <div className="pointer-events-none absolute inset-0 voucher-card-shine opacity-40" />
        <div className="pointer-events-none absolute -left-8 top-1/2 h-16 w-8 -translate-y-1/2 rounded-full bg-slate-100/90" />
        <div className="pointer-events-none absolute -right-8 top-1/2 h-16 w-8 -translate-y-1/2 rounded-full bg-slate-100/90" />

        <div className="relative flex items-start justify-between gap-2">
          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${theme.chip}`}>
            {isShipping ? <Truck className="h-3 w-3" /> : <TicketPercent className="h-3 w-3" />}
            {isShipping ? (lang === "EN" ? "Free ship" : "Ongkir") : lang === "EN" ? "Hot deal" : "Promo"}
          </span>
          {upcoming ? (
            <span className="rounded-full bg-amber-400/90 px-2 py-0.5 text-[10px] font-bold text-amber-950">
              {lang === "EN" ? "Soon" : "Segera"}
            </span>
          ) : (
            <Sparkles className="h-4 w-4 text-white/50" aria-hidden />
          )}
        </div>

        <h3 className="relative mt-3 line-clamp-2 text-base font-bold leading-snug text-white">
          {voucher.title || discountLabel}
        </h3>
        <p className={`relative mt-1 text-sm font-semibold ${theme.accent}`}>{discountLabel}</p>

        {voucher.description ? (
          <p className="relative mt-2 line-clamp-2 text-xs text-white/75">{voucher.description}</p>
        ) : null}

        <div className="relative mt-auto pt-4">
          <div className="flex items-center gap-2 rounded-xl border border-dashed border-white/35 bg-black/20 px-3 py-2">
            <span className="font-mono text-sm font-bold tracking-[0.2em] text-white">{code || "—"}</span>
            <button
              type="button"
              onClick={() => void onCopy()}
              disabled={!code || upcoming}
              className="ml-auto inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900 transition hover:bg-white/90 disabled:opacity-50"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? (lang === "EN" ? "Copied" : "Tersalin") : lang === "EN" ? "Copy" : "Salin"}
            </button>
          </div>

          <div className="mt-2 flex flex-wrap gap-x-2 gap-y-1 text-[10px] text-white/70">
            {minSpend ? <span>{minSpend}</span> : null}
            {quotaLabel ? <span>{minSpend ? "· " : ""}{quotaLabel}</span> : null}
            {timeLabel ? <span>· {timeLabel}</span> : null}
            {!upcoming && !isVoucherStarted(voucher) ? (
              <span>· {lang === "EN" ? "Not started" : "Belum aktif"}</span>
            ) : null}
          </div>

          {showDetailLink && voucher.id ? (
            <Link
              href={`/vouchers/${voucher.id}`}
              className="mt-3 inline-flex text-xs font-semibold text-white underline-offset-2 hover:underline"
            >
              {lang === "EN" ? "Terms & details" : "Syarat & detail"} →
            </Link>
          ) : null}
        </div>
      </div>
    </article>
  )
}
