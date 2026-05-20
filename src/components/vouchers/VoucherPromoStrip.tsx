"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Check, Copy, Sparkles, Tag } from "lucide-react"
import { usePublicVouchers } from "@/hooks/usePublicVouchers"
import { formatVoucherDiscountLabel } from "@/lib/vouchers"
import { copyVoucherCode } from "./copyVoucherCode"

type VoucherPromoStripProps = {
  lang: "EN" | "ID"
}

export default function VoucherPromoStrip({ lang }: VoucherPromoStripProps) {
  const { active, loading, hasAny } = usePublicVouchers()
  const [index, setIndex] = useState(0)
  const [copied, setCopied] = useState(false)

  const featured = active.slice(0, 5)

  useEffect(() => {
    if (featured.length <= 1) return
    const t = window.setInterval(() => {
      setIndex((i) => (i + 1) % featured.length)
    }, 5500)
    return () => window.clearInterval(t)
  }, [featured.length])

  if (loading || !hasAny || featured.length === 0) return null

  const current = featured[index] ?? featured[0]
  const code = String(current.code || "").trim().toUpperCase()
  const label = formatVoucherDiscountLabel(current, lang)

  const onCopy = async () => {
    const ok = await copyVoucherCode(code)
    if (!ok) return
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2000)
  }

  return (
    <section className="relative overflow-hidden border-y border-violet-200/60 bg-gradient-to-r from-slate-950 via-violet-950 to-fuchsia-950">
      <div className="pointer-events-none absolute inset-0 voucher-strip-grid opacity-30" />
      <div className="pointer-events-none absolute -left-20 top-0 h-full w-40 bg-gradient-to-r from-fuchsia-500/30 to-transparent blur-3xl" />
      <div className="pointer-events-none absolute -right-20 top-0 h-full w-40 bg-gradient-to-l from-cyan-500/25 to-transparent blur-3xl" />

      <div className="relative mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-fuchsia-200 ring-1 ring-white/20">
            <Sparkles className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-fuchsia-200/90">
              {lang === "EN" ? "Live promo" : "Promo aktif"}
            </p>
            <p className="truncate text-sm font-semibold text-white sm:text-base">
              <span className="text-fuchsia-200">{label}</span>
              {current.title ? <span className="text-white/80"> · {current.title}</span> : null}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          <div className="inline-flex items-center gap-2 rounded-xl border border-dashed border-white/30 bg-black/25 px-3 py-2 backdrop-blur-sm">
            <Tag className="h-4 w-4 shrink-0 text-amber-300" />
            <span className="font-mono text-sm font-bold tracking-[0.18em] text-white">{code}</span>
            <button
              type="button"
              onClick={() => void onCopy()}
              className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-slate-900 transition hover:bg-fuchsia-100"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? (lang === "EN" ? "Copied" : "Tersalin") : lang === "EN" ? "Copy" : "Salin"}
            </button>
          </div>
          <Link
            href="/cart"
            className="rounded-xl bg-gradient-to-r from-fuchsia-500 to-rose-500 px-4 py-2 text-xs font-bold text-white shadow-lg shadow-fuchsia-500/30 transition hover:brightness-110"
          >
            {lang === "EN" ? "Shop & save" : "Belanja & hemat"}
          </Link>
          {featured.length > 1 ? (
            <div className="hidden items-center gap-1 sm:flex" aria-hidden>
              {featured.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setIndex(i)}
                  className={`h-1.5 rounded-full transition-all ${
                    i === index ? "w-6 bg-white" : "w-1.5 bg-white/35 hover:bg-white/60"
                  }`}
                />
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  )
}
