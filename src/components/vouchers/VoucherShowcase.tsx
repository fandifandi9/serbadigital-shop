"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { ArrowRight, Gift, Sparkles, Truck } from "lucide-react"
import { usePublicVouchers } from "@/hooks/usePublicVouchers"
import VoucherCard from "./VoucherCard"

type VoucherShowcaseProps = {
  lang: "EN" | "ID"
}

type TabKey = "all" | "price" | "shipping"

export default function VoucherShowcase({ lang }: VoucherShowcaseProps) {
  const { loading, hasAny, active, upcoming, priceVouchers, shippingVouchers } = usePublicVouchers()
  const [tab, setTab] = useState<TabKey>("all")

  const displayed = useMemo(() => {
    if (tab === "price") return priceVouchers
    if (tab === "shipping") return shippingVouchers
    return active
  }, [tab, active, priceVouchers, shippingVouchers])

  if (!loading && !hasAny) return null

  const tabs: { key: TabKey; label: string; count: number }[] = [
    { key: "all", label: lang === "EN" ? "All" : "Semua", count: active.length },
    { key: "price", label: lang === "EN" ? "Discount" : "Diskon", count: priceVouchers.length },
    { key: "shipping", label: lang === "EN" ? "Shipping" : "Ongkir", count: shippingVouchers.length },
  ]

  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-violet-50/80 via-white to-white py-14 sm:py-16">
      <div className="pointer-events-none absolute left-1/2 top-0 h-48 w-[min(100%,720px)] -translate-x-1/2 rounded-full bg-fuchsia-200/30 blur-3xl" />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-white px-3 py-1 text-xs font-bold uppercase tracking-wider text-violet-700 shadow-sm">
              <Gift className="h-3.5 w-3.5" />
              {lang === "EN" ? "Vouchers & deals" : "Voucher & promo"}
            </p>
            <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {lang === "EN" ? "Save more on every order" : "Lebih hemat setiap belanja"}
            </h2>
            <p className="mt-2 max-w-xl text-sm text-slate-600">
              {lang === "EN"
                ? "Copy a code below, add to cart, and apply at checkout."
                : "Salin kode di bawah, masukkan ke keranjang, lalu pakai saat checkout."}
            </p>
          </div>
          <Link
            href="/cart"
            className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-sm transition hover:border-slate-300 hover:shadow"
          >
            {lang === "EN" ? "Go to cart" : "Ke keranjang"}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition ${
                tab === t.key
                  ? "bg-slate-900 text-white shadow-md"
                  : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
              }`}
            >
              {t.key === "shipping" ? <Truck className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
              {t.label}
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                  tab === t.key ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                }`}
              >
                {t.count}
              </span>
            </button>
          ))}
        </div>

        {loading ? (
          <div className="mt-8 flex gap-4 overflow-hidden">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-52 min-w-[280px] animate-pulse rounded-2xl bg-gradient-to-br from-slate-200 to-slate-100"
              />
            ))}
          </div>
        ) : displayed.length === 0 ? (
          <p className="mt-8 rounded-2xl border border-dashed border-slate-200 bg-white/80 px-4 py-8 text-center text-sm text-slate-500">
            {lang === "EN" ? "No vouchers in this category right now." : "Belum ada voucher di kategori ini."}
          </p>
        ) : (
          <div className="mt-8 -mx-4 flex gap-4 overflow-x-auto px-4 pb-4 snap-x snap-mandatory sm:mx-0 sm:px-0">
            {displayed.map((v, i) => (
              <div key={v.id} className="snap-center shrink-0">
                <VoucherCard voucher={v} index={i} lang={lang} />
              </div>
            ))}
          </div>
        )}

        {upcoming.length > 0 ? (
          <div className="mt-10 rounded-2xl border border-amber-200/80 bg-gradient-to-r from-amber-50 to-orange-50 p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-900/80">
              {lang === "EN" ? "Coming soon" : "Segera hadir"}
            </p>
            <div className="mt-3 flex gap-3 overflow-x-auto pb-1">
              {upcoming.slice(0, 4).map((v, i) => (
                <div key={v.id} className="min-w-[200px] max-w-[240px] shrink-0">
                  <VoucherCard voucher={v} index={i + 2} lang={lang} variant="compact" upcoming showDetailLink />
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  )
}
