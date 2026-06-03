"use client"

import Link from "next/link"
import { Check } from "lucide-react"
import { useApp } from "@/context/AppContext"

export default function B2bLandingPage() {
  const { lang, storefrontUser: user, setShowLogin } = useApp()
  const en = lang === "EN"

  return (
    <section className="mx-auto max-w-4xl px-4 py-16 sm:py-24">
      <div className="text-center">
        <p className="text-xs font-semibold uppercase tracking-widest text-gray-500">
          {en ? "B2B Partner Program" : "Program Mitra B2B"}
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
          {en ? "Wholesale catalog for your business" : "Katalog grosir untuk bisnis Anda"}
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-gray-600">
          {en
            ? "One product source, tier-based partner pricing. Orders are handled outside the website (WA, PO, transfer)."
            : "Satu sumber produk, harga mitra per tier. Transaksi di luar website (WA, PO, transfer)."}
        </p>
      </div>

      <ul className="mx-auto mt-10 max-w-md space-y-3 text-sm text-gray-700">
        {[
          en ? "Tier pricing set by admin after approval" : "Harga per tier ditetapkan admin setelah disetujui",
          en ? "Stock status: Ready or contact admin" : "Status stok: Ready atau hubungi admin",
          en ? "Fixed price per product (no variant pricing)" : "Harga fix per produk (tanpa harga varian)",
          en ? "Cannot combine with Affiliate on same account" : "Tidak bisa digabung Affiliate pada akun yang sama",
        ].map((line) => (
          <li key={line} className="flex items-start gap-2">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            {line}
          </li>
        ))}
      </ul>

      <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
        {user ? (
          <Link
            href="/b2b/apply"
            className="rounded-xl bg-gray-900 px-8 py-3 text-sm font-semibold text-white transition hover:bg-black"
          >
            {en ? "Apply as B2B partner" : "Ajukan jadi Mitra B2B"}
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => setShowLogin(true)}
            className="rounded-xl bg-gray-900 px-8 py-3 text-sm font-semibold text-white transition hover:bg-black"
          >
            {en ? "Login to apply" : "Masuk untuk mengajukan"}
          </button>
        )}
        <Link
          href="/b2b/catalog"
          className="rounded-xl border border-gray-300 bg-white px-8 py-3 text-sm font-semibold text-gray-900 transition hover:bg-gray-50"
        >
          {en ? "Partner catalog" : "Katalog mitra"}
        </Link>
      </div>
    </section>
  )
}
