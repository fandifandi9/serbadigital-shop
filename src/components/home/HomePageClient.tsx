"use client"

import Hero from "@/components/Hero"
import Categories from "@/components/Categories"
import Affiliate from "@/components/Affiliate"
import VoucherPromoStrip from "@/components/vouchers/VoucherPromoStrip"
import VoucherShowcase from "@/components/vouchers/VoucherShowcase"
import TrustBar from "@/components/home/TrustBar"
import ScrollReveal from "@/components/home/ScrollReveal"
import MobileShopBar from "@/components/home/MobileShopBar"

import { useEffect, useState } from "react"
import { pb } from "@/lib/pocketbase"
import { pbFile } from "@/lib/pbImage"
import Link from "next/link"
import { Star } from "lucide-react"
import { useApp } from "@/context/AppContext"
import { productUrl } from "@/lib/productSlug"

type HomeProduct = {
  id: string
  name_id?: string
  name_en?: string
  price?: number
  compare_price?: number
  image?: string[]
  rating_avg?: number
  rating?: number
  rating_count?: number
}

export default function HomePageClient() {
  const [products, setProducts] = useState<HomeProduct[]>([])
  const [loading, setLoading] = useState(true)

  const { lang } = useApp()

  useEffect(() => {
    const load = async () => {
      try {
        const res = await pb.collection("products").getList<HomeProduct>(1, 8, {
          filter: "is_active = true",
          sort: "-created",
        })

        setProducts(res.items)
      } catch (err) {
        if (process.env.NODE_ENV === "development") {
          console.error("ERROR LOAD HOME:", err)
        }
      } finally {
        setLoading(false)
      }
    }

    void load()
  }, [])

  return (
    <div className="pb-[calc(5rem+env(safe-area-inset-bottom,0px))] lg:pb-0">
      <Hero />

      <TrustBar />

      <ScrollReveal>
        <VoucherPromoStrip lang={lang} />
      </ScrollReveal>

      <ScrollReveal delayMs={80}>
        <Categories />
      </ScrollReveal>

      <ScrollReveal delayMs={100}>
        <VoucherShowcase lang={lang} />
      </ScrollReveal>

      <section className="mx-auto max-w-7xl px-6 py-16">
        <ScrollReveal>
          <div className="mb-6 flex items-center justify-between">
            <h2 className="text-2xl font-bold">
              {lang === "EN" ? "Latest Products" : "Produk Terbaru"}
            </h2>

            <Link href="/products" className="text-sm text-gray-500 hover:text-black">
              {lang === "EN" ? "View All" : "Lihat Semua"}
            </Link>
          </div>
        </ScrollReveal>

        {loading && (
          <p className="text-gray-400">{lang === "EN" ? "Loading..." : "Memuat..."}</p>
        )}

        {!loading && products.length === 0 && (
          <p className="text-gray-400">{lang === "EN" ? "No products" : "Belum ada produk"}</p>
        )}

        <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
          {products.map((p, idx) => {
            const name = lang === "EN" ? p.name_en || p.name_id : p.name_id

            const price = p.price || 0
            const compare = p.compare_price || 0
            const discount = compare > price
            const thumbUrl = p.image?.[0] ? pbFile("products", p.id, p.image[0]) : "/placeholder.png"
            const rating = Number(p.rating_avg ?? p.rating) || 0
            const ratingCount = Math.max(0, Number(p.rating_count) || 0)

            return (
              <ScrollReveal key={p.id} staggerIndex={Math.min(idx, 7)} className="h-full">
                <div className="flex h-full flex-col rounded-xl border border-gray-100 bg-white p-3 shadow-sm transition hover:shadow-md">
                  <Link href={productUrl(p)} className="block flex-1">
                    <img
                      src={thumbUrl}
                      loading="lazy"
                      decoding="async"
                      alt={name || ""}
                      className="aspect-square w-full cursor-pointer rounded-lg bg-gray-50 object-contain p-2"
                    />

                    <div className="mt-3 line-clamp-2 font-semibold text-gray-900">{name}</div>

                    <div className="mt-1.5 flex items-center gap-1 text-xs text-gray-500">
                      <Star className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-400" aria-hidden />
                      <span className="font-medium text-gray-700">{rating.toFixed(1)}</span>
                      <span>({ratingCount})</span>
                    </div>

                    {discount ? (
                      <div className="text-sm text-gray-400 line-through">
                        Rp {compare.toLocaleString("id-ID")}
                      </div>
                    ) : null}

                    <div className="font-bold text-black">Rp {price.toLocaleString("id-ID")}</div>
                  </Link>
                </div>
              </ScrollReveal>
            )
          })}
        </div>
      </section>

      <Affiliate />

      <MobileShopBar />
    </div>
  )
}
