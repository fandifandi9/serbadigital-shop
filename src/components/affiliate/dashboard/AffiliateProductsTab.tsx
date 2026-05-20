"use client"

import { useMemo, useState } from "react"
import { Link2, Plus, Search } from "lucide-react"
import { pbFile } from "@/lib/pbImage"
import {
  affiliateReferralUrl,
  estimateCommissionAmount,
  formatCommissionLabel,
  type AffiliateCommissionRule,
} from "@/lib/affiliate"
import { formatRp, formatRpShort } from "@/lib/affiliateDashboardStats"
import AffiliateReferralLinkModal, {
  type ReferralLinkModalData,
} from "./AffiliateReferralLinkModal"
import { useAffiliateDashboard } from "./AffiliateDashboardContext"

type Filter = "all" | "active" | "available"

export default function AffiliateProductsTab() {
  const {
    en,
    lang,
    profile,
    rules,
    pickedProductIds,
    pickProduct,
    unpickProduct,
    productStats,
    referredOrderCount,
    pendingPaymentOrders,
    awaitingPaymentSoldByProduct,
    reload,
  } = useAffiliateDashboard()
  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState<Filter>("all")
  const [busyId, setBusyId] = useState<string | null>(null)
  const [linkModal, setLinkModal] = useState<ReferralLinkModalData | null>(null)
  const [pickError, setPickError] = useState<string | null>(null)

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rules.filter((rule) => {
      const prod = rule.expand?.product
      const name = `${prod?.name_id || ""} ${prod?.name_en || ""}`.toLowerCase()
      if (q && !name.includes(q)) return false
      const picked = pickedProductIds.has(rule.product || "")
      if (filter === "active") return picked
      if (filter === "available") return !picked
      return true
    })
  }, [rules, search, filter, pickedProductIds])

  const openLinkModal = (rule: AffiliateCommissionRule) => {
    if (!profile.referral_code) return
    setPickError(null)
    setLinkModal({ rule, referralCode: profile.referral_code })
  }

  const handlePick = async (rule: AffiliateCommissionRule) => {
    const productId = rule.product || ""
    if (!productId) return
    setPickError(null)
    setBusyId(productId)
    try {
      const res = await pickProduct(productId)
      if (!res.ok) {
        setPickError(res.error || (en ? "Failed to claim product" : "Gagal mengambil produk"))
        return
      }
      await reload()
      openLinkModal(rule)
    } finally {
      setBusyId(null)
    }
  }

  const handleUnpick = async (productId: string) => {
    if (
      !confirm(
        en
          ? "Stop promoting this product? Your referral link will be deactivated for it."
          : "Berhenti mempromosikan produk ini? Link referral untuk produk ini tidak aktif lagi."
      )
    ) {
      return
    }
    setBusyId(productId)
    try {
      const res = await unpickProduct(productId)
      if (!res.ok) {
        setPickError(res.error || (en ? "Failed to release product" : "Gagal melepas produk"))
        return
      }
      await reload()
    } finally {
      setBusyId(null)
    }
  }

  const filters: { id: Filter; labelId: string; labelEn: string }[] = [
    { id: "all", labelId: "Semua", labelEn: "All" },
    { id: "active", labelId: "Aktif", labelEn: "Active" },
    { id: "available", labelId: "Tersedia", labelEn: "Available" },
  ]

  return (
    <>
      <AffiliateReferralLinkModal
        open={!!linkModal}
        data={linkModal}
        en={en}
        lang={lang}
        onClose={() => setLinkModal(null)}
      />

      <div className="space-y-6">
        <div className="rounded-2xl border border-gray-100 bg-white px-4 py-3 text-sm text-gray-600">
          <p>
            {en
              ? "Admin publishes products and commission rates. You choose which products to promote — only picked products get an active referral link and commission."
              : "Admin mempublikasikan produk dan besaran komisi. Anda memilih produk yang ingin dipromosikan — hanya produk yang diambil yang mendapat link referral aktif dan komisi."}
          </p>
          {referredOrderCount > 0 || pendingPaymentOrders > 0 ? (
            <p className="mt-2 text-xs font-medium text-gray-500">
              {en
                ? `Paid orders: ${referredOrderCount}${pendingPaymentOrders > 0 ? ` · awaiting payment: ${pendingPaymentOrders}` : ""}`
                : `Pesanan lunas: ${referredOrderCount}${pendingPaymentOrders > 0 ? ` · menunggu bayar: ${pendingPaymentOrders}` : ""}`}
            </p>
          ) : null}
        </div>

        {pickError ? (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900 whitespace-pre-wrap">
            {pickError}
          </div>
        ) : null}

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative max-w-md flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={en ? "Search products…" : "Cari produk…"}
              className="w-full rounded-xl border border-gray-200 bg-white py-3 pl-10 pr-4 text-sm outline-none focus:border-gray-400"
            />
          </div>
          <div className="flex rounded-xl border border-gray-200 bg-white p-1">
            {filters.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`rounded-lg px-4 py-2 text-sm font-medium ${
                  filter === f.id ? "bg-gray-900 text-white" : "text-gray-600 hover:bg-gray-50"
                }`}
              >
                {en ? f.labelEn : f.labelId}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <p className="rounded-2xl border border-gray-200 bg-white py-12 text-center text-sm text-gray-500">
            {filter === "available"
              ? en
                ? "No new products available — you may have picked all published items."
                : "Tidak ada produk baru — semua produk yang dipublikasikan mungkin sudah Anda ambil."
              : en
                ? "No products match your search."
                : "Tidak ada produk yang cocok."}
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {filtered.map((rule) => (
              <ProductCard
                key={rule.id}
                rule={rule}
                en={en}
                lang={lang}
                isPicked={pickedProductIds.has(rule.product || "")}
                busy={busyId === rule.product}
                stats={productStats.get(rule.product || "")}
                awaitingQty={awaitingPaymentSoldByProduct[rule.product || ""] || 0}
                onViewLink={() => openLinkModal(rule)}
                onPick={() => void handlePick(rule)}
                onUnpick={() => void handleUnpick(rule.product)}
              />
            ))}
          </div>
        )}
      </div>
    </>
  )
}

function ProductCard({
  rule,
  en,
  lang,
  isPicked,
  busy,
  stats,
  awaitingQty,
  onViewLink,
  onPick,
  onUnpick,
}: {
  rule: AffiliateCommissionRule
  en: boolean
  lang: "ID" | "EN"
  isPicked: boolean
  busy: boolean
  stats?: { sold: number; earned: number; clicks: number }
  awaitingQty?: number
  onViewLink: () => void
  onPick: () => void
  onUnpick: () => void
}) {
  const prod = rule.expand?.product
  const price = Number(prod?.price) || 0
  const commission = estimateCommissionAmount(
    price,
    rule.commission_type,
    Number(rule.commission_value) || 0
  )
  const img =
    prod?.image?.[0] && prod.id ? pbFile("products", prod.id, prod.image[0]) : "/placeholder.png"
  const name = prod?.name_id || prod?.name_en || "Produk"
  const soldPaid = stats?.sold ?? 0
  const earned = stats?.earned ?? 0
  const clicks = stats?.clicks ?? 0
  const soldLabel = soldPaid > 0 ? String(soldPaid) : awaitingQty && awaitingQty > 0 ? "0*" : "0"

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
      <div className="relative">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={img} alt="" className="h-44 w-full object-cover" />
        <div className="absolute left-3 top-3 flex gap-2">
          <span className="rounded-lg bg-white/95 px-2 py-1 text-xs font-medium text-gray-700 shadow">
            {en ? "Product" : "Produk"}
          </span>
        </div>
        {isPicked ? (
          <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2 py-1 text-xs font-semibold text-white">
            <Link2 className="h-3 w-3" />
            {en ? "Active" : "Aktif"}
          </span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-semibold text-gray-900 line-clamp-2">{name}</h3>
        <p className="mt-1 text-xs text-gray-500">
          {en ? "Selling price" : "Harga jual"}: {formatRp(price)}
        </p>
        <div className="mt-3 rounded-xl bg-gray-50 px-3 py-2.5">
          <p className="text-xs text-gray-500">{en ? "Commission per sale" : "Komisi per penjualan"}</p>
          <p className="text-sm font-bold text-gray-900">
            {formatCommissionLabel(rule.commission_type, Number(rule.commission_value) || 0, lang)}
            <span className="ml-1 font-normal text-gray-600">· {formatRp(commission)}</span>
          </p>
        </div>
        {isPicked ? (
          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-gray-100 pt-3 text-center text-xs">
            <div>
              <p className="font-bold text-gray-900">{clicks}</p>
              <p className="text-gray-400">{en ? "Clicks" : "Klik"}</p>
            </div>
            <div>
              <p className="font-bold text-gray-900">{soldLabel}</p>
              <p className="text-gray-400">
                {en ? "Sold" : "Terjual"}
                {awaitingQty && awaitingQty > 0 && soldPaid === 0 ? (
                  <span className="block text-[10px] text-amber-600">
                    {awaitingQty} {en ? "awaiting pay" : "menunggu bayar"}
                  </span>
                ) : null}
              </p>
            </div>
            <div>
              <p className="font-bold text-gray-900">{formatRpShort(earned)}</p>
              <p className="text-gray-400">Earned</p>
            </div>
          </div>
        ) : null}
        {isPicked ? (
          <>
            <button
              type="button"
              onClick={onViewLink}
              disabled={busy}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gray-900 py-2.5 text-sm font-semibold text-white hover:bg-gray-800 disabled:opacity-50"
            >
              <Link2 className="h-4 w-4" />
              {en ? "View referral link" : "Lihat Link Referral"}
            </button>
            <button
              type="button"
              onClick={onUnpick}
              disabled={busy}
              className="mt-2 w-full text-center text-xs text-gray-500 underline hover:text-gray-800 disabled:opacity-50"
            >
              {en ? "Stop promoting" : "Berhenti promosi"}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={onPick}
            disabled={busy}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border-2 border-gray-900 bg-white py-2.5 text-sm font-semibold text-gray-900 hover:bg-gray-50 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            {busy
              ? en
                ? "Processing…"
                : "Memproses…"
              : en
                ? "Get referral link"
                : "Ambil Link Referral"}
          </button>
        )}
      </div>
    </article>
  )
}
