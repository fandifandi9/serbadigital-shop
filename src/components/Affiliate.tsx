"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useApp } from "@/context/AppContext"
import { Check } from "lucide-react"

export default function Affiliate() {
  const router = useRouter()
  const { lang, storefrontUser: user, ready, setShowLogin } = useApp()
  const en = lang === "EN"

  const goAffiliateApply = () => {
    if (!ready) return
    if (!user) {
      setShowLogin(true)
      return
    }
    router.push("/affiliate/apply")
  }

  return (
    <section className="relative z-10 py-28 bg-gradient-to-b from-white to-gray-50">
      <div className="max-w-6xl mx-auto px-6 text-center">
        <p className="text-xs tracking-widest text-gray-400 uppercase mb-3">
          {en ? "Partnership Program" : "Program Kemitraan"}
        </p>

        <h2 className="text-4xl md:text-5xl font-bold mb-4">
          {en ? "Join & Earn More Income" : "Gabung & Hasilkan Lebih Banyak"}
        </h2>

        <p className="text-gray-500 max-w-xl mx-auto mb-16">
          {en
            ? "Two profitable programs for those who want to grow with us"
            : "Dua program menguntungkan untuk berkembang bersama kami"}
        </p>

        <div className="grid md:grid-cols-2 gap-10 text-left">
          <div className="relative z-10 rounded-3xl bg-white p-10 shadow-sm transition hover:shadow-lg">
            <div className="mb-6">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-gray-100">
                🔗
              </div>
              <h3 className="text-xl font-semibold mb-2">
                {en ? "Affiliate Program" : "Program Affiliate"}
              </h3>
              <p className="text-gray-500 text-sm">
                {en
                  ? "Recommend our products and earn commissions from every sale."
                  : "Rekomendasikan produk dan dapatkan komisi dari setiap penjualan."}
              </p>
            </div>

            <ul className="mb-8 space-y-3 text-sm text-gray-600">
              <li className="flex items-center gap-2">
                <Check size={16} /> {en ? "Up to 25% commission" : "Komisi hingga 25%"}
              </li>
              <li className="flex items-center gap-2">
                <Check size={16} /> {en ? "Real-time tracking" : "Tracking real-time"}
              </li>
              <li className="flex items-center gap-2">
                <Check size={16} /> {en ? "Monthly payouts" : "Pembayaran bulanan"}
              </li>
              <li className="flex items-center gap-2">
                <Check size={16} /> {en ? "Promo materials" : "Materi promosi"}
              </li>
              <li className="flex items-center gap-2">
                <Check size={16} /> {en ? "Support team" : "Tim support"}
              </li>
            </ul>

            <button
              type="button"
              onClick={goAffiliateApply}
              className="relative z-20 w-full cursor-pointer rounded-xl bg-black py-3 text-center text-sm font-semibold text-white transition hover:bg-gray-800 active:scale-[0.99]"
            >
              {en ? "Join Affiliate →" : "Gabung Affiliate →"}
            </button>

            <p className="mt-3 text-center text-xs text-gray-400">
              {en ? "Login required · Commission per product" : "Wajib login · Komisi per produk"}
            </p>
          </div>

          <div className="rounded-3xl bg-gradient-to-br from-black to-gray-800 p-10 text-left text-white shadow-lg transition hover:scale-[1.02]">
            <div className="mb-6">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-white/10">
                🛒
              </div>
              <h3 className="text-xl font-semibold mb-2">
                {en ? "Reseller Program" : "Program Reseller"}
              </h3>
              <p className="text-gray-300 text-sm">
                {en
                  ? "Sell products with reseller pricing and grow your business."
                  : "Jual produk dengan harga reseller dan bangun bisnismu."}
              </p>
            </div>

            <ul className="mb-8 space-y-3 text-sm text-gray-300">
              <li className="flex items-center gap-2">
                <Check size={16} /> {en ? "Up to 40% discount" : "Diskon hingga 40%"}
              </li>
              <li className="flex items-center gap-2">
                <Check size={16} /> {en ? "Exclusive products" : "Produk eksklusif"}
              </li>
              <li className="flex items-center gap-2">
                <Check size={16} />{" "}
                {en ? "Preferential supply for resellers" : "Ketersediaan prioritas untuk reseller"}
              </li>
              <li className="flex items-center gap-2">
                <Check size={16} /> {en ? "Business training" : "Training bisnis"}
              </li>
              <li className="flex items-center gap-2">
                <Check size={16} /> {en ? "Official certificate" : "Sertifikat resmi"}
              </li>
            </ul>

            <Link
              href="/b2b/apply"
              className="block w-full rounded-xl bg-white py-3 text-center text-sm font-semibold text-black transition hover:opacity-90"
            >
              {en ? "Join B2B Partner →" : "Gabung Mitra B2B →"}
            </Link>

            <p className="mt-3 text-center text-xs text-gray-400">
              {en ? "Separate from Affiliate — tier pricing by admin" : "Terpisah dari Affiliate — harga per tier dari admin"}
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
