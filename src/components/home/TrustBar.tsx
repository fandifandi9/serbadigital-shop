"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { CreditCard, Headphones, ShieldCheck, Truck, X } from "lucide-react"
import { useApp } from "@/context/AppContext"
import { openWhatsAppChat } from "@/lib/whatsappStorefront"

const ITEMS = [
  { Icon: Truck, key: "ship" },
  { Icon: ShieldCheck, key: "secure" },
  { Icon: CreditCard, key: "pay" },
  { Icon: Headphones, key: "cs" },
] as const

type TrustKey = (typeof ITEMS)[number]["key"]

type TrustDetail = {
  title: string
  sub: string
  modalTitle: string
  intro: string
  points: string[]
  ctaLabel?: string
  ctaHref?: string
  ctaAction?: "chat"
}

export default function TrustBar() {
  const { lang } = useApp()
  const en = lang === "EN"
  const [active, setActive] = useState<TrustKey | null>(null)

  const close = useCallback(() => setActive(null), [])

  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close()
    }
    document.body.style.overflow = "hidden"
    window.addEventListener("keydown", onKey)
    return () => {
      document.body.style.overflow = ""
      window.removeEventListener("keydown", onKey)
    }
  }, [active, close])

  const copy: Record<TrustKey, { title: string; sub: string }> = {
    ship: {
      title: en ? "Nationwide shipping" : "Kirim ke seluruh Indonesia",
      sub: en ? "Trusted couriers" : "Ekspedisi terpercaya",
    },
    secure: {
      title: en ? "Secure checkout" : "Checkout aman",
      sub: en ? "Your data is protected" : "Data Anda terlindungi",
    },
    pay: {
      title: en ? "Flexible payment" : "Pembayaran fleksibel",
      sub: en ? "Transfer & payment gateway" : "Transfer & gateway pembayaran",
    },
    cs: {
      title: en ? "Responsive support" : "CS responsif",
      sub: en ? "Chat & help when you need it" : "Chat & bantuan saat dibutuhkan",
    },
  }

  const details: Record<TrustKey, TrustDetail> = {
    ship: {
      ...copy.ship,
      modalTitle: en ? "Shipping across Indonesia" : "Pengiriman ke seluruh Indonesia",
      intro: en
        ? "We ship to cities and districts nationwide using reliable courier partners. Shipping cost is calculated at checkout from product weight and your delivery address."
        : "Kami kirim ke kota dan kecamatan di seluruh Indonesia melalui ekspedisi terpercaya. Ongkir dihitung otomatis saat checkout berdasarkan berat barang dan alamat tujuan Anda.",
      points: en
        ? [
            "Multiple shipping options (regular, express—depending on availability).",
            "Order status & tracking updates in your account after dispatch.",
            "Professional shipping labels so couriers can deliver accurately.",
            "Our team helps if there is a delay or delivery issue.",
          ]
        : [
            "Pilihan layanan pengiriman (reguler/ekspres—sesuai ketersediaan).",
            "Status pesanan & nomor resi dapat dicek di akun setelah paket dikirim.",
            "Label pengiriman rapi agar kurir mudah menemukan alamat Anda.",
            "Tim kami siap bantu jika ada keterlambatan atau kendala penerimaan.",
          ],
      ctaLabel: en ? "View shipping info" : "Info pengiriman",
      ctaHref: "/contact",
    },
    secure: {
      ...copy.secure,
      modalTitle: en ? "Safe & transparent checkout" : "Checkout aman & transparan",
      intro: en
        ? "Your shopping data is handled carefully. We only use your information to process orders, payments, and customer support—not to sell to third parties."
        : "Data belanja Anda kami kelola dengan hati-hati. Informasi dipakai untuk memproses pesanan, pembayaran, dan layanan pelanggan—bukan untuk dijual ke pihak lain.",
      points: en
        ? [
            "Website access over secure connection (HTTPS).",
            "Order history & payment status visible in your account.",
            "Payment proof uploaded securely for manual transfer verification.",
            "Admin verification before order is processed—reduces fraud risk.",
          ]
        : [
            "Akses website melalui koneksi aman (HTTPS).",
            "Riwayat pesanan & status pembayaran terlihat di akun Anda.",
            "Bukti transfer diunggah dengan aman untuk verifikasi admin.",
            "Pesanan diproses setelah pembayaran terverifikasi—meminimalkan risiko penipuan.",
          ],
    },
    pay: {
      ...copy.pay,
      modalTitle: en ? "Payment methods" : "Cara pembayaran",
      intro: en
        ? "Choose a payment method that suits you. Order total is shown clearly before you pay—no hidden fees at checkout."
        : "Pilih metode bayar yang paling nyaman. Total pesanan ditampilkan jelas sebelum Anda bayar—tanpa biaya tersembunyi di checkout.",
      points: en
        ? [
            "Bank transfer with upload payment proof (verified by our team).",
            "Integrated payment gateway when enabled by the store.",
            "Payment & order status updates in your order detail page.",
            "Invoice / order summary available for your records.",
          ]
        : [
            "Transfer bank + unggah bukti bayar (diverifikasi tim kami).",
            "Payment gateway terintegrasi jika diaktifkan di toko.",
            "Status pembayaran & pesanan diperbarui di halaman detail pesanan.",
            "Ringkasan pesanan tersedia untuk arsip Anda.",
          ],
      ctaLabel: en ? "Start shopping" : "Mulai belanja",
      ctaHref: "/products",
    },
    cs: {
      ...copy.cs,
      modalTitle: en ? "We're here to help" : "Kami siap membantu",
      intro: en
        ? "Not sure which product fits your needs? Ask us about stock, variants, shipping, or pre-orders—we reply as soon as we can during business hours."
        : "Bingung pilih produk? Tanya stok, varian, ongkir, atau status PO—kami balas secepat mungkin pada jam operasional.",
      points: en
        ? [
            "Live chat on the website (icon at bottom corner).",
            "Help choosing gear: cameras, drones, lights, tripods & more.",
            "Order & payment guidance until your package ships.",
            "Contact page for email, WhatsApp, and other channels.",
          ]
        : [
            "Chat langsung di website (ikon pojok bawah).",
            "Bantu pilih gear: kamera, drone, lampu, tripod, dan lainnya.",
            "Panduan pesanan & pembayaran sampai paket dikirim.",
            "Halaman kontak untuk email, WhatsApp, dan channel lain.",
          ],
      ctaLabel: en ? "Open chat now" : "Buka chat sekarang",
      ctaAction: "chat",
    },
  }

  const activeDetail = active ? details[active] : null
  const ActiveIcon = active ? ITEMS.find((i) => i.key === active)?.Icon : null

  return (
    <>
      <section
        className="relative border-y border-zinc-200/80 bg-white/90 backdrop-blur-sm"
        aria-label={en ? "Store trust highlights" : "Keunggulan toko"}
      >
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 sm:py-5">
          <p className="mb-3 text-center text-[11px] font-medium uppercase tracking-[0.18em] text-zinc-400">
            {en ? "Tap to learn more" : "Ketuk untuk penjelasan"}
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
            {ITEMS.map(({ Icon, key }) => {
              const isActive = active === key
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActive(key)}
                  aria-expanded={isActive}
                  aria-haspopup="dialog"
                  className={`group flex w-full items-start gap-3 rounded-xl border px-3 py-3 text-left transition sm:px-4 ${
                    isActive
                      ? "border-amber-300 bg-amber-50/80 ring-2 ring-amber-200/80"
                      : "border-zinc-100 bg-zinc-50/80 hover:border-amber-200/60 hover:bg-amber-50/50"
                  }`}
                >
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-amber-700 shadow-sm ring-1 ring-zinc-200/80 transition group-hover:scale-105 group-hover:text-amber-600">
                    <Icon className="h-4 w-4" strokeWidth={2.25} aria-hidden />
                  </span>
                  <div className="min-w-0 pt-0.5">
                    <p className="text-xs font-bold leading-tight text-zinc-900 sm:text-sm">{copy[key].title}</p>
                    <p className="mt-0.5 text-[10px] leading-snug text-zinc-500 sm:text-xs">{copy[key].sub}</p>
                    <p className="mt-1 text-[10px] font-semibold text-amber-700/90 sm:text-[11px] max-sm:opacity-90 sm:opacity-0 sm:transition sm:group-hover:opacity-100">
                      {en ? "Details →" : "Selengkapnya →"}
                    </p>
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      </section>

      {active && activeDetail ? (
        <div
          className="trust-modal-root fixed inset-0 z-[200] flex items-end justify-center p-4 sm:items-center"
          role="presentation"
          onClick={close}
        >
          <div className="absolute inset-0 bg-zinc-950/50 backdrop-blur-[2px]" aria-hidden />

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="trust-modal-title"
            className="trust-modal-panel relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3 border-b border-zinc-100 bg-gradient-to-r from-amber-50/90 to-white px-5 py-4">
              {ActiveIcon ? (
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-amber-700 shadow-sm ring-1 ring-amber-100">
                  <ActiveIcon className="h-5 w-5" strokeWidth={2.25} aria-hidden />
                </span>
              ) : null}
              <div className="min-w-0 flex-1 pr-6">
                <h2 id="trust-modal-title" className="text-lg font-bold text-zinc-900">
                  {activeDetail.modalTitle}
                </h2>
                <p className="mt-1 text-sm text-zinc-600">{activeDetail.intro}</p>
              </div>
              <button
                type="button"
                onClick={close}
                className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-600 transition hover:bg-zinc-50"
                aria-label={en ? "Close" : "Tutup"}
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>

            <ul className="space-y-3 px-5 py-4">
              {activeDetail.points.map((point) => (
                <li key={point} className="flex gap-2.5 text-sm leading-relaxed text-zinc-700">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" aria-hidden />
                  {point}
                </li>
              ))}
            </ul>

            <div className="flex flex-wrap gap-2 border-t border-zinc-100 bg-zinc-50/80 px-5 py-4">
              {activeDetail.ctaAction === "chat" ? (
                <button
                  type="button"
                  onClick={() => {
                    void openWhatsAppChat({ lang })
                    close()
                  }}
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center rounded-full bg-zinc-900 px-5 text-sm font-semibold text-white transition hover:bg-zinc-800 sm:flex-none"
                >
                  {activeDetail.ctaLabel}
                </button>
              ) : activeDetail.ctaHref ? (
                <Link
                  href={activeDetail.ctaHref}
                  onClick={close}
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center rounded-full bg-zinc-900 px-5 text-sm font-semibold text-white transition hover:bg-zinc-800 sm:flex-none"
                >
                  {activeDetail.ctaLabel}
                </Link>
              ) : null}
              <button
                type="button"
                onClick={close}
                className="inline-flex min-h-[42px] flex-1 items-center justify-center rounded-full border border-zinc-200 bg-white px-5 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-50 sm:flex-none"
              >
                {en ? "Got it" : "Mengerti"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}
