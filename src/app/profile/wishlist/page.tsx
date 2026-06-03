"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { pb } from "@/lib/pocketbase"
import { pbFile } from "@/lib/pbImage"
import { useWishlist } from "@/context/WishlistContext"
import { useCart } from "@/context/CartContext"
import { Heart, ShoppingCart } from "lucide-react"
import { productUrl } from "@/lib/productSlug"

type Product = {
  id: string
  name_id?: string
  name_en?: string
  price?: number
  compare_price?: number
  image?: string[]
  brand?: string
  category?: string
  sku?: string
  weight?: number
}

const formatCurrency = (value?: number) => `Rp ${(value || 0).toLocaleString("id-ID")}`

export default function ProfileWishlistPage() {
  const { productIds, loading, toggle } = useWishlist()
  const { addToCart } = useCart()

  const [products, setProducts] = useState<Product[]>([])
  const [loadingProducts, setLoadingProducts] = useState(false)

  const ids = useMemo(() => Array.from(productIds), [productIds])

  useEffect(() => {
    const load = async () => {
      if (ids.length === 0) {
        setProducts([])
        return
      }

      setLoadingProducts(true)
      try {
        const filter = ids.map((id) => `id = "${id.replaceAll('"', '\\"')}"`).join(" || ")
        const res = await pb.collection("products").getFullList<Product>({
          filter: `(${filter})`,
          sort: "-created",
        })
        setProducts(res || [])
      } catch (err) {
        console.error("LOAD WISHLIST PRODUCTS ERROR:", err)
        setProducts([])
      } finally {
        setLoadingProducts(false)
      }
    }

    void load()
  }, [ids])

  return (
    <div>
      <div className="border-b border-gray-100 px-8 py-7">
        <h1 className="text-2xl font-bold text-gray-900">Wishlist</h1>
        <p className="mt-1 text-sm text-gray-500">{ids.length} produk tersimpan</p>
      </div>

      <div className="px-8 py-8">
        {loading || loadingProducts ? (
          <div className="text-sm text-gray-500">Memuat wishlist...</div>
        ) : products.length === 0 ? (
          <div className="rounded-3xl border border-gray-100 bg-gray-50 p-10 text-center text-gray-500">
            Wishlist kamu masih kosong.
            <div className="mt-6">
              <Link href="/products" className="inline-flex rounded-2xl bg-gray-900 px-6 py-3 text-sm font-semibold text-white hover:bg-black">
                Jelajahi Produk
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((p) => {
              const imgUrl = p.image?.[0] ? pbFile("products", p.id, p.image[0]) : "/placeholder.png"
              return (
                <div key={p.id} className="overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-sm">
                  <Link href={productUrl(p)} className="block">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={imgUrl} alt={p.name_id || p.name_en || "Produk"} className="aspect-square w-full bg-gray-50 object-contain p-2" />
                  </Link>

                  <div className="p-5">
                    <div className="text-xs font-medium text-gray-500">{p.brand || p.category || "-"}</div>
                    <Link href={productUrl(p)} className="mt-2 block text-sm font-semibold text-gray-900 hover:underline">
                      {p.name_id || p.name_en || "Produk"}
                    </Link>

                    <div className="mt-3 flex items-center justify-between gap-3">
                      <div className="text-base font-bold text-gray-900">{formatCurrency(p.price)}</div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void toggle(p.id)}
                          className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                          aria-label="Remove from wishlist"
                        >
                          <Heart className="h-5 w-5 fill-rose-500 text-rose-500" />
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            void addToCart({
                              id: p.id,
                              product_id: p.id,
                              name: p.name_id || p.name_en || "Produk",
                              sku: p.sku,
                              brand: p.brand,
                              price: Number(p.price) || 0,
                              compare_price: Number(p.compare_price) || 0,
                              image: p.image?.[0],
                              image_collection: "products",
                              image_record_id: p.id,
                              weight: Number(p.weight) || 0,
                              quantity: 1,
                              selected: true,
                            })
                          }}
                          className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-gray-900 text-white hover:bg-black"
                          aria-label="Tambah ke keranjang"
                        >
                          <ShoppingCart className="h-5 w-5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
