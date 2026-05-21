"use client"

import { useEffect, useMemo, useState } from "react"
import { useCart } from "@/context/CartContext"
import { useApp } from "@/context/AppContext"
import { useRouter } from "next/navigation"
import { pbFile } from "@/lib/pbImage"
import { pb } from "@/lib/pocketbase"
import Link from "next/link"
import { promptStorefrontSignIn } from "@/lib/authNavigation"
import { ArrowLeft, ShieldCheck, Trash2 } from "lucide-react"
import CartQuantityInput from "@/components/cart/CartQuantityInput"

const formatCurrency = (value?: number) => `Rp ${(value || 0).toLocaleString("id-ID")}`

type VoucherLite = {
  id: string
  code?: string
  title?: string
  is_active?: boolean
  /** Di admin: Publik vs Hidden — biasanya hanya Publik yang bisa dibaca klien toko (aturan PocketBase). */
  is_public?: boolean
  starts_at?: string
  ends_at?: string
  min_subtotal?: number
  benefit_scope?: "price" | "shipping" | string
  target_scope?: "all" | "product" | string
  target_product_ids?: string
  discount_type?: "percent" | "nominal" | string
  discount_value?: number
  max_discount?: number
}

const benefitScopeOf = (v: VoucherLite) =>
  String(v.benefit_scope || "price").toLowerCase() === "shipping" ? "shipping" : "price"

export default function CartPage() {
  const { items, updateQty, toggleItem, toggleAll, setAllSelected, removeItem, getMaxQty, refreshCartStock, stockSyncing } =
    useCart()
  const { storefrontUser: user, ready, setShowLogin, lang } = useApp()
  const router = useRouter()

  /** Preferensi untuk dibawa ke checkout (URL) — pemakaian resmi di checkout */
  const [hintPriceCode, setHintPriceCode] = useState<string | null>(null)
  const [hintShippingCode, setHintShippingCode] = useState<string | null>(null)
  const [allVouchers, setAllVouchers] = useState<VoucherLite[]>([])
  const [voucherLoading, setVoucherLoading] = useState(false)

  useEffect(() => {
    if (!ready) return
    if (!user) promptStorefrontSignIn({ returnTo: "/cart", setShowLogin })
  }, [ready, user, setShowLogin])

  useEffect(() => {
    if (!ready || !user) return
    void refreshCartStock()
  }, [ready, user, refreshCartStock])

  useEffect(() => {
    let cancelled = false
    const loadVouchers = async () => {
      setVoucherLoading(true)
      try {
        const rows = await pb.collection("vouchers").getFullList<VoucherLite>({
          sort: "-created",
          filter: "is_active = true",
        })
        if (!cancelled) setAllVouchers(rows || [])
      } catch {
        if (!cancelled) setAllVouchers([])
      } finally {
        if (!cancelled) setVoucherLoading(false)
      }
    }
    void loadVouchers()
    return () => {
      cancelled = true
    }
  }, [])

  // ================= DATA =================
  const selectedItems = items.filter((i) => i.selected)

  const subtotal = selectedItems.reduce(
    (acc, i) => acc + i.price * i.quantity,
    0
  )

  const isEmpty = items.length === 0

  const allSelected = items.length > 0 && selectedItems.length === items.length
  const hasCheckedItems = selectedItems.length > 0
  const selectedCountLabel = `${selectedItems.length} produk`

  /** Parsing tanggal PocketBase / SQLite: `2026-05-18 17:28:00`, ISO, dll. */
  const parseMs = (value?: string) => {
    const raw = String(value || "").trim()
    if (!raw) return null
    let ms = Date.parse(raw)
    if (!Number.isFinite(ms)) {
      const normalized = raw.includes("T") ? raw : raw.replace(/^(\d{4}-\d{2}-\d{2})\s+/, "$1T")
      ms = Date.parse(normalized)
    }
    return Number.isFinite(ms) ? ms : null
  }
  const nowMs = Date.now()

  const isVoucherAvailable = (v: VoucherLite) => {
    if (!v.is_active) return false
    const ends = parseMs(v.ends_at)
    if (ends && nowMs > ends) return false
    return true
  }

  const isVoucherStarted = (v: VoucherLite) => {
    const starts = parseMs(v.starts_at)
    return !starts || nowMs >= starts
  }

  const availableVouchers = useMemo(() => allVouchers.filter(isVoucherAvailable), [allVouchers])

  /** Aktif di jadwal: sudah mulai, belum kedaluwarsa (dari kumpulan available) */
  const vouchersActiveNow = useMemo(
    () => availableVouchers.filter((v) => isVoucherStarted(v)),
    [availableVouchers]
  )

  /** Terjadwal: belum waktu mulai (Soon) */
  const vouchersUpcoming = useMemo(
    () => availableVouchers.filter((v) => !isVoucherStarted(v)),
    [availableVouchers]
  )

  const formatVoucherStart = (startsAt?: string) => {
    const ms = parseMs(startsAt)
    if (!ms) return "—"
    return new Date(ms).toLocaleString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
  }

  const isVoucherEligibleForCurrentSelection = (v: VoucherLite) => {
    if (!isVoucherAvailable(v)) return false
    if (!isVoucherStarted(v)) return false
    const minSubtotal = Math.max(0, Number(v.min_subtotal) || 0)
    if (subtotal < minSubtotal) return false
    const targetScope = String(v.target_scope || "all").toLowerCase() === "product" ? "product" : "all"
    if (targetScope !== "product") return true
    const allowedIds = String(v.target_product_ids || "")
      .split(/[,;\n]/)
      .map((x) => x.trim())
      .filter(Boolean)
    if (allowedIds.length === 0) return false
    const selectedProductIds = new Set(selectedItems.map((it) => String(it.product_id || "").trim()).filter(Boolean))
    return allowedIds.some((id) => selectedProductIds.has(id))
  }

  const getVoucherIneligibleReason = (v: VoucherLite) => {
    if (!isVoucherAvailable(v)) return "Voucher tidak tersedia"
    if (!isVoucherStarted(v)) return "Voucher belum berlaku"
    const minSubtotal = Math.max(0, Number(v.min_subtotal) || 0)
    if (subtotal < minSubtotal) {
      const diff = Math.max(0, minSubtotal - subtotal)
      return `Tambah belanja ${formatCurrency(diff)} lagi`
    }
    const targetScope = String(v.target_scope || "all").toLowerCase() === "product" ? "product" : "all"
    if (targetScope === "product") {
      const allowedIds = String(v.target_product_ids || "")
        .split(/[,;\n]/)
        .map((x) => x.trim())
        .filter(Boolean)
      if (allowedIds.length === 0) return "Voucher produk belum punya target"
      const selectedProductIds = new Set(selectedItems.map((it) => String(it.product_id || "").trim()).filter(Boolean))
      const hasTarget = allowedIds.some((id) => selectedProductIds.has(id))
      if (!hasTarget) return "Tambah produk yang sesuai voucher"
    }
    return "Tidak cocok dengan ketentuan"
  }

  useEffect(() => {
    if (!hasCheckedItems) {
      setHintPriceCode(null)
      setHintShippingCode(null)
    }
  }, [hasCheckedItems])

  const resolveCode = (code: string) =>
    availableVouchers.find((x) => String(x.code || "").trim().toUpperCase() === code.trim().toUpperCase()) ||
    null

  useEffect(() => {
    if (!hintPriceCode) return
    const v = resolveCode(hintPriceCode)
    if (!v || benefitScopeOf(v) !== "price" || !isVoucherEligibleForCurrentSelection(v)) {
      setHintPriceCode(null)
    }
  }, [hintPriceCode, availableVouchers, subtotal, selectedItems])

  useEffect(() => {
    if (!hintShippingCode) return
    const v = resolveCode(hintShippingCode)
    if (!v || benefitScopeOf(v) !== "shipping" || !isVoucherEligibleForCurrentSelection(v)) {
      setHintShippingCode(null)
    }
  }, [hintShippingCode, availableVouchers, subtotal, selectedItems])

  const selectVoucherHint = (v: VoucherLite) => {
    if (!isVoucherEligibleForCurrentSelection(v)) return
    const code = String(v.code || "").trim().toUpperCase()
    if (benefitScopeOf(v) === "shipping") setHintShippingCode(code)
    else setHintPriceCode(code)
  }

  // ================= ACTION =================
  const handleCheckout = () => {
    if (selectedItems.length === 0) return
    const params = new URLSearchParams()
    const vp = hintPriceCode?.trim().toUpperCase() || ""
    const vs = hintShippingCode?.trim().toUpperCase() || ""
    if (vp) params.set("voucher_price", vp)
    if (vs) params.set("voucher_shipping", vs)
    const q = params.toString()
    router.push(q ? `/checkout?${q}` : "/checkout")
  }

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-gray-500">
        {lang === "EN" ? "Loading cart…" : "Memuat keranjang…"}
      </div>
    )
  }

  if (!user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-4 text-center">
        <p className="text-sm text-gray-600">
          {lang === "EN" ? "Sign in to view your cart." : "Masuk untuk melihat keranjang."}
        </p>
        <button
          type="button"
          onClick={() => promptStorefrontSignIn({ returnTo: "/cart", setShowLogin })}
          className="rounded-xl bg-gray-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-black"
        >
          {lang === "EN" ? "Sign in" : "Masuk"}
        </button>
      </div>
    )
  }

  // ================= UI =================
  return (
    <div className="min-h-screen bg-white">
      <div
        className={`mx-auto max-w-7xl px-6 pt-16 ${!isEmpty && hasCheckedItems ? "pb-36 lg:pb-24" : "pb-24"}`}
      >
        <div className="mb-8 flex items-start gap-4">
          <button
            type="button"
            onClick={() => router.back()}
            className="mt-1 inline-flex h-10 w-10 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
            aria-label="Back"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>

          <div>
            <h1 className="text-2xl font-bold text-gray-900">Keranjang Belanja</h1>
            <p className="text-sm text-gray-500">{items.length} produk</p>
          </div>
        </div>

        {isEmpty ? (
          <div className="rounded-3xl border border-gray-100 bg-gray-50 p-10 text-center text-gray-500">
            Keranjang masih kosong
            <div className="mt-6">
              <Link href="/products" className="inline-flex rounded-xl bg-gray-900 px-6 py-3 text-sm font-semibold text-white hover:bg-black">
                Mulai Belanja
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-8 lg:grid-cols-[1fr_420px]">
            {/* LEFT */}
            <div className="space-y-4">
              <div className="flex items-center justify-between rounded-2xl border border-gray-100 bg-white px-4 py-3 shadow-sm">
                <label className="flex items-center gap-3 text-sm font-semibold text-gray-900">
                  <input type="checkbox" checked={allSelected} onChange={toggleAll} />
                  <span className="font-semibold">Pilih Semua ({items.length})</span>
                </label>

                <button
                  type="button"
                  className="text-sm text-gray-500 hover:text-gray-900"
                  onClick={() => setAllSelected(false)}
                >
                  Batal pilih
                </button>
              </div>

              {items.map((item) => {
                const imgUrl = !item.image
                  ? "/placeholder.png"
                  : item.image.startsWith("http")
                    ? item.image
                    : pbFile(
                        item.image_collection === "product_variants" ? "product_variants" : "products",
                        item.image_record_id || (item.image_collection === "product_variants" ? item.variant_id || item.id : item.product_id || item.id),
                        item.image
                      )
                const compare = Number(item.compare_price) || 0
                const price = Number(item.price) || 0
                const hasDiscount = compare > price
                const discountPct = hasDiscount ? Math.round(((compare - price) / compare) * 100) : 0
                const rowSubtotal = price * item.quantity

                return (
                  <div
                    key={item.id}
                    className="flex gap-4 rounded-3xl border border-gray-100 bg-white p-5 shadow-sm"
                  >
                    <input
                      type="checkbox"
                      className="mt-2"
                      checked={item.selected}
                      onChange={() => toggleItem(item.id)}
                      aria-label="Select item"
                    />

                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={imgUrl}
                      alt={item.name}
                      className="h-24 w-24 rounded-2xl object-cover"
                    />

                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-gray-500">
                            {item.brand || "-"}
                          </div>
                          <div className="mt-1 line-clamp-2 text-sm font-semibold text-gray-900">
                            {item.name}
                          </div>

                          <div className="mt-2 flex flex-wrap gap-2 text-xs text-gray-500">
                            {item.sku && (
                              <span className="rounded-full bg-gray-100 px-3 py-1">SKU: {item.sku}</span>
                            )}
                            {(() => {
                              const max = getMaxQty(item)
                              if (max === null) return null
                              return (
                                <span className="rounded-full bg-amber-50 px-3 py-1 text-amber-900">
                                  {lang === "EN" ? `Stock: ${max}` : `Stok: ${max}`}
                                </span>
                              )
                            })()}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-gray-200 text-gray-500 hover:bg-gray-50"
                          aria-label="Remove"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
                        <div>
                          <div className="text-lg font-bold text-gray-900">{formatCurrency(price)}</div>
                          {hasDiscount && (
                            <div className="mt-1 flex items-center gap-2">
                              <div className="text-xs text-gray-400 line-through">{formatCurrency(compare)}</div>
                              <div className="text-xs font-semibold text-rose-600">-{discountPct}%</div>
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-4">
                          <CartQuantityInput
                            value={item.quantity}
                            max={getMaxQty(item)}
                            lang={lang === "EN" ? "EN" : "ID"}
                            onChange={(qty) => updateQty(item.id, qty)}
                          />

                          <div className="text-right">
                            <div className="text-xs text-gray-500">Subtotal:</div>
                            <div className="text-sm font-bold text-gray-900">{formatCurrency(rowSubtotal)}</div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}

              <Link
                href="/products"
                className="flex items-center justify-center gap-2 rounded-3xl border border-dashed border-gray-200 bg-white py-4 text-sm font-semibold text-gray-700 hover:bg-gray-50"
              >
                + Tambah produk lain
              </Link>
            </div>

            {/* RIGHT */}
            <aside className="h-fit rounded-3xl border border-gray-100 bg-white p-6 shadow-sm lg:sticky lg:top-24">
              <h2 className="text-lg font-bold text-gray-900">Ringkasan Pesanan</h2>

              <div className="mt-6 space-y-4">
                <div>
                  <p className="text-xs font-semibold tracking-[0.14em] text-gray-500">INFORMASI KETERSEDIAAN VOUCHER</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-gray-500">
                    Promo yang tidak kedaluwarsa:{" "}
                    <span className="font-semibold text-gray-700">berlaku sekarang</span> vs{" "}
                    <span className="font-semibold text-gray-700">jadwal mulai mendatang</span>.
                  </p>
                </div>

                {voucherLoading ? (
                  <p className="text-xs text-gray-500">Memuat data voucher...</p>
                ) : (
                  <>
                    <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/50 p-3">
                      <p className="text-xs font-bold text-emerald-900">
                        Berlaku sekarang
                        <span className="ml-1.5 font-semibold text-emerald-700">({vouchersActiveNow.length})</span>
                      </p>
                      <p className="mt-0.5 text-[10px] text-emerald-800/80">Sudah memasuki periode promo.</p>
                      {vouchersActiveNow.length === 0 ? (
                        <p className="mt-2 text-xs text-gray-600">Belum ada voucher dalam periode berlaku.</p>
                      ) : (
                        <ul className="mt-2 space-y-2">
                          {vouchersActiveNow.slice(0, 6).map((v) => {
                            const scope = benefitScopeOf(v)
                            return (
                              <li
                                key={v.id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-100 bg-white/90 px-2.5 py-2 text-xs"
                              >
                                <span className="min-w-0 font-medium text-gray-800">
                                  {v.code || "—"} ·{" "}
                                  {v.discount_type === "percent"
                                    ? `${v.discount_value || 0}%`
                                    : formatCurrency(Number(v.discount_value) || 0)}
                                </span>
                                <span className="flex shrink-0 items-center gap-1.5">
                                  <span className="rounded-full bg-gray-100 px-1.5 py-0.5 text-[9px] font-bold text-gray-600">
                                    {scope === "shipping" ? "Ongkir" : "Harga"}
                                  </span>
                                  <span className="rounded-full bg-emerald-600 px-1.5 py-0.5 text-[9px] font-semibold text-white">
                                    Aktif
                                  </span>
                                  <Link
                                    href={`/vouchers/${v.id}`}
                                    className="text-[10px] font-semibold text-emerald-800 underline-offset-2 hover:underline"
                                  >
                                    Detail
                                  </Link>
                                </span>
                              </li>
                            )
                          })}
                        </ul>
                      )}
                      {vouchersActiveNow.length > 6 ? (
                        <p className="mt-2 text-[10px] text-emerald-800/70">
                          +{vouchersActiveNow.length - 6} lainnya — buka detail voucher untuk info lengkap.
                        </p>
                      ) : null}
                    </div>

                    <div className="rounded-2xl border border-amber-200/80 bg-amber-50/50 p-3">
                      <p className="text-xs font-bold text-amber-950">
                        Akan datang
                        <span className="ml-1.5 font-semibold text-amber-900">({vouchersUpcoming.length})</span>
                      </p>
                      <p className="mt-0.5 text-[10px] text-amber-900/80">Belum waktu mulai — terjadwal.</p>
                      {vouchersUpcoming.length === 0 ? (
                        <p className="mt-2 text-xs text-gray-600">Tidak ada voucher mendatang yang dijadwalkan.</p>
                      ) : (
                        <ul className="mt-2 space-y-2">
                          {vouchersUpcoming.slice(0, 6).map((v) => {
                            const scope = benefitScopeOf(v)
                            return (
                              <li
                                key={v.id}
                                className="flex flex-col gap-1 rounded-lg border border-amber-100 bg-white/90 px-2.5 py-2 text-xs sm:flex-row sm:items-center sm:justify-between sm:gap-2"
                              >
                                <div className="min-w-0 font-medium text-gray-800">
                                  {v.code || "—"} ·{" "}
                                  {v.discount_type === "percent"
                                    ? `${v.discount_value || 0}%`
                                    : formatCurrency(Number(v.discount_value) || 0)}
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="rounded-full bg-gray-100 px-1.5 py-0.5 text-[9px] font-bold text-gray-600">
                                    {scope === "shipping" ? "Ongkir" : "Harga"}
                                  </span>
                                  <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[9px] font-semibold text-white">
                                    Soon
                                  </span>
                                  <span className="text-[10px] text-amber-950/90">Mulai {formatVoucherStart(v.starts_at)}</span>
                                  <Link
                                    href={`/vouchers/${v.id}`}
                                    className="text-[10px] font-semibold text-amber-900 underline-offset-2 hover:underline"
                                  >
                                    Detail
                                  </Link>
                                </div>
                              </li>
                            )
                          })}
                        </ul>
                      )}
                      {vouchersUpcoming.length > 6 ? (
                        <p className="mt-2 text-[10px] text-amber-900/70">+{vouchersUpcoming.length - 6} lainnya.</p>
                      ) : null}
                    </div>
                  </>
                )}
              </div>

              {!hasCheckedItems ? (
                <div className="mt-6 rounded-2xl border border-dashed border-gray-200 bg-gray-50 px-4 py-5 text-sm text-gray-500">
                  Centang minimal 1 produk untuk subtotal, memilih voucher ke checkout, dan tombol checkout.
                </div>
              ) : (
                <>
                  <div className="mt-6 space-y-2 text-sm">
                    <div className="flex items-center justify-between">
                      <div className="text-gray-600">Subtotal ({selectedCountLabel})</div>
                      <div className="font-semibold text-gray-900">{formatCurrency(subtotal)}</div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleCheckout}
                    className="mt-4 w-full rounded-2xl bg-gray-900 px-5 py-4 text-sm font-semibold text-white transition hover:bg-black lg:mt-5"
                  >
                    Checkout ({selectedCountLabel})
                  </button>
                  <p className="mt-2 text-center text-[11px] text-gray-500 lg:hidden">
                    Voucher opsional — scroll ke bawah untuk memilih promo
                  </p>

                  <div className="mt-6 rounded-2xl border border-dashed border-gray-200 p-3">
                    <p className="text-xs font-semibold tracking-[0.08em] text-gray-600">VOUCHER — PILIH UNTUK CHECKOUT</p>
                    <p className="mt-1 text-[11px] text-gray-500">
                      Hanya dari voucher <span className="font-semibold text-gray-700">yang sudah berlaku</span>. Yang memenuhi syarat keranjang
                      bisa dipilih (pakai resmi di checkout).
                    </p>
                    {voucherLoading ? (
                      <p className="mt-2 text-xs text-gray-500">Memuat voucher...</p>
                    ) : vouchersActiveNow.length === 0 ? (
                      <p className="mt-2 text-xs text-gray-500">Belum ada voucher dalam periode berlaku untuk dipilih.</p>
                    ) : (
                      <div className="mt-3 space-y-1.5">
                        {vouchersActiveNow.slice(0, 8).map((v) => {
                          const eligibleNow = hasCheckedItems ? isVoucherEligibleForCurrentSelection(v) : true
                          const reason = hasCheckedItems && !eligibleNow ? getVoucherIneligibleReason(v) : ""
                          const code = String(v.code || "").trim().toUpperCase()
                          const scope = benefitScopeOf(v)
                          const isHint =
                            (scope === "price" && hintPriceCode?.trim().toUpperCase() === code) ||
                            (scope === "shipping" && hintShippingCode?.trim().toUpperCase() === code)
                          const progressTarget = Math.max(0, Number(v.min_subtotal) || 0)
                          const progressPct =
                            hasCheckedItems && progressTarget > 0
                              ? Math.max(0, Math.min(100, Math.round((subtotal / progressTarget) * 100)))
                              : 0
                          return (
                            <div
                              key={v.id}
                              className={`rounded-xl border px-2.5 py-2 transition-all duration-300 ${
                                hasCheckedItems && !eligibleNow
                                  ? "border-gray-200 bg-gray-50/80 opacity-60"
                                  : isHint
                                    ? scope === "shipping"
                                      ? "border-sky-300 bg-gradient-to-r from-sky-50 to-white shadow-sm"
                                      : "border-emerald-300 bg-gradient-to-r from-emerald-50 to-white shadow-sm"
                                    : "border-gray-200 bg-white hover:-translate-y-0.5 hover:border-gray-300 hover:shadow-sm"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="min-w-0 truncate text-xs font-medium text-gray-700" title={v.title || v.code || ""}>
                                  {v.code || "-"} ·{" "}
                                  {v.discount_type === "percent"
                                    ? `${v.discount_value || 0}%`
                                    : formatCurrency(Number(v.discount_value) || 0)}
                                </div>
                                <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                                  <span className="rounded-full bg-gray-100 px-1.5 py-0.5 text-[9px] font-bold text-gray-600">
                                    {scope === "shipping" ? "Ongkir" : "Harga"}
                                  </span>
                                  {isHint ? (
                                    <>
                                      <span
                                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold text-white ${
                                          scope === "shipping" ? "bg-sky-600" : "bg-emerald-600"
                                        }`}
                                      >
                                        Dipilih
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          scope === "shipping" ? setHintShippingCode(null) : setHintPriceCode(null)
                                        }
                                        className="text-[10px] font-semibold text-rose-600 hover:text-rose-800"
                                      >
                                        Hapus
                                      </button>
                                    </>
                                  ) : eligibleNow ? (
                                    <button
                                      type="button"
                                      onClick={() => selectVoucherHint(v)}
                                      className="rounded-full border border-gray-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-gray-800 hover:bg-gray-50"
                                    >
                                      Pilih
                                    </button>
                                  ) : null}
                                  <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                                    Berlaku
                                  </span>
                                  <Link href={`/vouchers/${v.id}`} className="text-[10px] font-semibold text-gray-600 hover:text-gray-900">
                                    Detail
                                  </Link>
                                </div>
                              </div>
                              {hasCheckedItems && !eligibleNow ? (
                                <p className="mt-1.5 text-[11px] font-semibold text-rose-600">{reason}</p>
                              ) : null}
                              {hasCheckedItems && progressTarget > 0 ? (
                                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-gray-100">
                                  <div
                                    className={`h-full rounded-full transition-all duration-500 ${
                                      eligibleNow ? "bg-emerald-500" : "bg-amber-500"
                                    }`}
                                    style={{ width: `${progressPct}%` }}
                                  />
                                </div>
                              ) : null}
                              <div className="mt-1 flex items-center justify-between text-[10px] text-gray-500">
                                <span>Min. belanja {formatCurrency(Number(v.min_subtotal) || 0)}</span>
                                <span>{hasCheckedItems && progressTarget > 0 ? `${progressPct}%` : ""}</span>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>

                  {(hintPriceCode || hintShippingCode) && (
                    <p className="mt-3 text-[11px] text-gray-600">
                      Voucher dipilih akan diisi otomatis di checkout. Ubah atau hapus di atas jika perlu.
                    </p>
                  )}
                </>
              )}

              <div className="mt-4 flex items-center justify-center gap-2 text-xs text-gray-500">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Transaksi aman & terenkripsi
              </div>
            </aside>
          </div>
        )}
      </div>

      {!isEmpty && hasCheckedItems ? (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-gray-200 bg-white/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(0,0,0,0.08)] backdrop-blur-sm lg:hidden">
          <button
            type="button"
            onClick={handleCheckout}
            className="w-full rounded-2xl bg-gray-900 px-5 py-3.5 text-sm font-semibold text-white hover:bg-black"
          >
            Checkout · {formatCurrency(subtotal)}
          </button>
        </div>
      ) : null}
    </div>
  )
}