"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { Check, Copy, Sparkles, TicketPercent, Truck } from "lucide-react"
import { pb } from "@/lib/pocketbase"
import {
  formatVoucherDiscountLabel,
  formatVoucherMinSpend,
  sortVouchersByImpact,
  vouchersForProduct,
  type VoucherRecord,
} from "@/lib/vouchers"
import { copyVoucherCode } from "./copyVoucherCode"

type ProductVoucherPanelProps = {
  productId: string
  lang: "EN" | "ID"
  unitPrice?: number
}

export default function ProductVoucherPanel({ productId, lang, unitPrice }: ProductVoucherPanelProps) {
  const [rows, setRows] = useState<VoucherRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      setLoading(true)
      try {
        const list = await pb.collection("vouchers").getFullList<VoucherRecord>({
          sort: "-created",
          filter: "is_active = true",
        })
        if (!cancelled) setRows(list || [])
      } catch {
        if (!cancelled) setRows([])
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [productId])

  const applicable = useMemo(
    () => sortVouchersByImpact(vouchersForProduct(rows, productId)).slice(0, 4),
    [rows, productId]
  )

  if (loading) {
    return (
      <div className="mt-4 h-24 animate-pulse rounded-2xl bg-gradient-to-r from-violet-100 to-fuchsia-50" />
    )
  }

  if (applicable.length === 0) return null

  const onCopy = async (v: VoucherRecord) => {
    const code = String(v.code || "").trim()
    const ok = await copyVoucherCode(code)
    if (!ok) return
    setCopiedId(v.id)
    window.setTimeout(() => setCopiedId(null), 2000)
  }

  return (
    <div className="relative mt-5 overflow-hidden rounded-2xl border border-violet-200/80 bg-gradient-to-br from-violet-50 via-white to-fuchsia-50 p-4 shadow-sm">
      <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-fuchsia-300/25 blur-2xl" />
      <div className="pointer-events-none absolute -bottom-6 -left-6 h-24 w-24 rounded-full bg-violet-400/20 blur-2xl" />

      <div className="relative flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white shadow-md">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-violet-800">
              {lang === "EN" ? "Vouchers for this item" : "Voucher untuk produk ini"}
            </p>
            <p className="text-sm text-slate-600">
              {lang === "EN"
                ? `${applicable.length} promo can be used at checkout`
                : `${applicable.length} promo bisa dipakai saat checkout`}
            </p>
          </div>
        </div>
        <Link
          href="/cart"
          className="text-xs font-semibold text-violet-700 underline-offset-2 hover:underline"
        >
          {lang === "EN" ? "Use in cart →" : "Pakai di keranjang →"}
        </Link>
      </div>

      <ul className="relative mt-4 space-y-2">
        {applicable.map((v, i) => {
          const isShipping = String(v.benefit_scope || "").toLowerCase() === "shipping"
          const code = String(v.code || "").trim().toUpperCase()
          const discount = formatVoucherDiscountLabel(v, lang)
          const min = formatVoucherMinSpend(v, lang)
          const copied = copiedId === v.id

          return (
            <li
              key={v.id}
              className="flex flex-col gap-2 rounded-xl border border-white/80 bg-white/90 p-3 shadow-sm ring-1 ring-violet-100/80 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 items-start gap-3">
                <span
                  className={`mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                    isShipping
                      ? "bg-cyan-100 text-cyan-700"
                      : i % 2 === 0
                        ? "bg-fuchsia-100 text-fuchsia-700"
                        : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {isShipping ? <Truck className="h-4 w-4" /> : <TicketPercent className="h-4 w-4" />}
                </span>
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900">{discount}</p>
                  {v.title ? <p className="truncate text-xs text-slate-500">{v.title}</p> : null}
                  <div className="mt-1 flex flex-wrap gap-x-2 text-[11px] text-slate-500">
                    {min ? <span>{min}</span> : null}
                    {unitPrice && min && unitPrice > 0 ? (
                      <span className="text-violet-600">
                        · {lang === "EN" ? "Applied at checkout" : "Berlaku saat checkout"}
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2 sm:pl-2">
                <span className="rounded-lg bg-slate-100 px-2.5 py-1.5 font-mono text-xs font-bold tracking-wider text-slate-800">
                  {code}
                </span>
                <button
                  type="button"
                  onClick={() => void onCopy(v)}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-black"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? (lang === "EN" ? "OK" : "OK") : lang === "EN" ? "Copy" : "Salin"}
                </button>
                <Link
                  href={`/vouchers/${v.id}`}
                  className="hidden text-xs font-semibold text-slate-600 hover:text-slate-900 sm:inline"
                >
                  {lang === "EN" ? "Info" : "Info"}
                </Link>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
