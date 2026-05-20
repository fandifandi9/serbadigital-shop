"use client"

import { useCallback, useRef, useState } from "react"
import { Check, ChevronDown, Link2 } from "lucide-react"
import {
  AFFILIATE_PROGRAM_TERMS_SECTIONS,
  AFFILIATE_TERMS_ACCEPTED_KEY,
} from "@/lib/affiliateProgramTerms"

type Props = {
  en?: boolean
  commissionHighlight?: string
  productCount?: number
  payoutLabel?: string
  onContinue: () => void
}

export default function AffiliateApplyTermsStep({
  en = false,
  commissionHighlight = "8%",
  productCount = 100,
  payoutLabel,
  onContinue,
}: Props) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [scrolledToEnd, setScrolledToEnd] = useState(
    () =>
      typeof window !== "undefined" &&
      sessionStorage.getItem(AFFILIATE_TERMS_ACCEPTED_KEY) === "1"
  )

  const checkScroll = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 24
    if (atBottom) {
      setScrolledToEnd(true)
      sessionStorage.setItem(AFFILIATE_TERMS_ACCEPTED_KEY, "1")
    }
  }, [])

  const payout = payoutLabel || (en ? "Monthly" : "Bulanan")

  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm sm:p-8">
      <span className="inline-flex rounded-xl bg-gray-100 p-3 text-gray-700">
        <Link2 className="h-5 w-5" />
      </span>
      <h1 className="mt-4 text-2xl font-bold text-gray-900 sm:text-3xl">
        {en ? "Serbadigital Affiliate Program" : "Program Affiliate Serbadigital"}
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-gray-600 sm:text-base">
        {en ? (
          <>
            Earn up to <strong>{commissionHighlight} per transaction</strong> by promoting Serbadigital
            products. Read and understand the terms below before registering.
          </>
        ) : (
          <>
            Hasilkan komisi hingga <strong>{commissionHighlight} per transaksi</strong> dengan mempromosikan
            produk Serbadigital. Baca dan pahami syarat & ketentuan berikut sebelum mendaftar.
          </>
        )}
      </p>

      <div className="mt-8 grid grid-cols-3 divide-x divide-gray-100 border-y border-gray-100 py-6">
        <div className="px-2 text-center">
          <p className="text-xl font-bold text-gray-900 sm:text-2xl">{commissionHighlight}</p>
          <p className="mt-1 text-xs text-gray-500 sm:text-sm">
            {en ? "Commission / sale" : "Komisi per transaksi"}
          </p>
        </div>
        <div className="px-2 text-center">
          <p className="text-xl font-bold text-gray-900 sm:text-2xl">{productCount}+</p>
          <p className="mt-1 text-xs text-gray-500 sm:text-sm">
            {en ? "Products available" : "Produk tersedia"}
          </p>
        </div>
        <div className="px-2 text-center">
          <p className="text-xl font-bold text-gray-900 sm:text-2xl">{payout}</p>
          <p className="mt-1 text-xs text-gray-500 sm:text-sm">
            {en ? "Payout schedule" : "Jadwal pencairan"}
          </p>
        </div>
      </div>

      <div className="relative mt-6">
        <div
          ref={scrollRef}
          onScroll={checkScroll}
          className="max-h-[280px] overflow-y-auto rounded-xl border border-gray-100 bg-gray-50/80 p-4 sm:max-h-[320px] sm:p-5"
        >
          {AFFILIATE_PROGRAM_TERMS_SECTIONS.map((section) => (
            <section key={section.titleId} className="mb-5 last:mb-0">
              <h2 className="text-sm font-bold text-gray-900">
                {en ? section.titleEn : section.titleId}
              </h2>
              <ul className="mt-2 space-y-2">
                {(en ? section.itemsEn : section.itemsId).map((item) => (
                  <li key={item} className="flex gap-2 text-sm text-gray-600">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        {!scrolledToEnd ? (
          <p className="pointer-events-none absolute bottom-3 left-0 right-0 flex items-center justify-center gap-1 text-xs text-gray-400">
            <ChevronDown className="h-3.5 w-3.5 animate-bounce" />
            {en ? "Scroll down to read all terms" : "Scroll ke bawah untuk membaca seluruh syarat & ketentuan"}
          </p>
        ) : null}
      </div>

      <button
        type="button"
        disabled={!scrolledToEnd}
        onClick={onContinue}
        className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-400 enabled:bg-gray-900 enabled:text-white enabled:hover:bg-gray-800"
      >
        {scrolledToEnd ? (
          <>
            <Check className="h-4 w-4" />
            {en ? "I have read & agree — Continue" : "Saya Telah Membaca & Setuju — Lanjut Daftar"}
          </>
        ) : en ? (
          "Scroll to read all terms first"
        ) : (
          "Baca seluruh syarat & ketentuan terlebih dahulu"
        )}
      </button>
    </div>
  )
}