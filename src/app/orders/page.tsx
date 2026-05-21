"use client"

import { Suspense, useEffect, useMemo, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useApp } from "@/context/AppContext"
import { pocketBaseAuthorizationHeader } from "@/lib/pocketbase"
import { useCart } from "@/context/CartContext"
import { pbFile } from "@/lib/pbImage"
import Link from "next/link"
import { redirectToSignIn } from "@/lib/authNavigation"
import { CheckCircle2, Clock, Package, Truck, XCircle, MapPin, Star } from "lucide-react"
import { getOrderAction } from "@/lib/orderActions"
import OrderActionButton from "@/components/OrderActionButton"
// NOTE: tracking url is stored on orders (set by admin). Customer doesn't need read access to expeditions.

type OrderSummary = {
  id: string
  user_id?: string
  order_number?: string
  created?: string
  status?: string
  total?: number
  payment_method?: string
  payment_mode?: string
  tracking_number?: string
  tracking_url?: string
  items?: unknown

  // PB expand: expedition relation
  expand?: {
    expedition?: {
      id: string
      name: string
      tracking_url_template?: string
    }
  }
}

type OrderItem = {
  id?: string
  product_id?: string
  variant_id?: string
  name?: string
  sku?: string
  brand?: string
  price?: number
  compare_price?: number
  image?: string
  image_collection?: "products" | "product_variants"
  image_record_id?: string
  weight?: number
  quantity?: number
}

type OrderStatus = "pending" | "processing" | "shipped" | "completed" | "cancelled"

const formatCurrency = (value?: number) => `Rp ${(value || 0).toLocaleString("id-ID")}`

const formatDate = (value?: string) => {
  if (!value) return "-"
  const d = new Date(value)
  return d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" })
}

const statusMeta = (status?: string) => {
  const s = (status || "pending") as OrderStatus

  switch (s) {
    case "processing":
      return { label: "Diproses", badge: "bg-blue-50 text-blue-700 border-blue-200", Icon: Package }
    case "shipped":
      return { label: "Dalam Pengiriman", badge: "bg-purple-50 text-purple-700 border-purple-200", Icon: Truck }
    case "completed":
      return { label: "Pesanan Diterima", badge: "bg-emerald-50 text-emerald-700 border-emerald-200", Icon: CheckCircle2 }
    case "cancelled":
      return { label: "Dibatalkan", badge: "bg-rose-50 text-rose-700 border-rose-200", Icon: XCircle }
    case "pending":
    default:
      return { label: "Menunggu", badge: "bg-amber-50 text-amber-700 border-amber-200", Icon: Clock }
  }
}

const paymentLabel = (payment?: string, paymentMode?: string) => {
  const mode = String(paymentMode || "").toLowerCase()
  const method = String(payment || "").toLowerCase()
  if (mode === "gateway" || method === "gateway") return "Payment gateway"
  if (method === "manual") return "Transfer bank (manual)"
  if (method === "transfer") return "Transfer"
  return payment ? payment : "-"
}

const parseItems = (raw: unknown): OrderItem[] => {
  if (!raw) return []
  if (Array.isArray(raw)) return raw as OrderItem[]
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw) as unknown
      return Array.isArray(parsed) ? (parsed as OrderItem[]) : []
    } catch {
      return []
    }
  }
  return []
}

function OrdersPageClient() {
  const { storefrontUser: user, ready, setToast } = useApp()
  const router = useRouter()
  const searchParams = useSearchParams()
  const { addToCart } = useCart()

  const [orders, setOrders] = useState<OrderSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<OrderStatus | "all">("all")


  useEffect(() => {
    if (!ready) return
    if (!user) {
      redirectToSignIn(router)
      return
    }
  }, [ready, user, router])

  useEffect(() => {
    setOrders([])
    setLoading(true)

    const load = async () => {
      if (!ready) return
      if (!user?.id) {
        setOrders([])
        setLoading(false)
        return
      }

      const auth = pocketBaseAuthorizationHeader()
      if (!auth) {
        setOrders([])
        setLoading(false)
        return
      }

      try {
        const res = await fetch("/api/orders/me", {
          headers: { Authorization: auth },
          cache: "no-store",
        })
        if (!res.ok) {
          setOrders([])
          return
        }
        const data = (await res.json()) as { items?: OrderSummary[] }
        const uid = user.id
        const items = (data.items || []).filter((row) => String(row.user_id || "").trim() === uid)
        setOrders(items)
      } catch (err) {
        console.error("LOAD ORDERS ERROR:", err)
        setOrders([])
      } finally {
        setLoading(false)
      }
    }

    void load()
  }, [ready, user?.id])

  useEffect(() => {
    if (!ready) return
    const from = String(searchParams.get("from") || "").trim().toLowerCase()
    if (from !== "invoice") return
    setToast({ type: "success", message: "Kembali dari invoice." })
    router.replace("/orders")
  }, [ready, searchParams, setToast, router])

  const filteredOrders = useMemo(() => {
    if (activeTab === "all") return orders
    return orders.filter((o) => (o.status || "pending") === activeTab)
  }, [activeTab, orders])

  const countStatus = (status: OrderStatus | "all") => {
    if (status === "all") return orders.length
    return orders.filter((o) => (o.status || "pending") === status).length
  }

  const tabs: { label: string; value: OrderStatus | "all" }[] = [
    { label: "Semua", value: "all" },
    { label: "Menunggu", value: "pending" },
    { label: "Diproses", value: "processing" },
    { label: "Dikirim", value: "shipped" },
    { label: "Selesai", value: "completed" },
    { label: "Dibatalkan", value: "cancelled" },
  ]

  if (!ready || loading) {
    return <div className="p-10 text-center text-gray-400">Loading...</div>
  }

  if (!user?.id) {
    return <div className="p-10 text-center text-gray-400">Harus login untuk melihat pesanan</div>
  }

  return (
    <div className="min-h-screen bg-white">
      <div className="mx-auto max-w-7xl px-6 pb-24 pt-16">
        <div className="mb-10">
          <h1 className="text-3xl font-bold text-gray-900">Riwayat Pesanan</h1>
          <p className="mt-1 text-sm text-gray-500">{orders.length} pesanan total</p>
        </div>

        <div className="mb-8 flex flex-wrap gap-2">
          {tabs.map((t) => {
            const active = activeTab === t.value
            const count = countStatus(t.value)
            return (
              <button
                key={t.value}
                type="button"
                onClick={() => setActiveTab(t.value)}
                className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                  active
                    ? "bg-gray-900 text-white"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {t.label} {t.value === "all" ? "" : `(${count})`}
              </button>
            )
          })}
        </div>

        {filteredOrders.length === 0 ? (
          <div className="rounded-3xl border border-gray-100 bg-gray-50 p-10 text-center text-gray-500">
            Belum ada pesanan.
            <div className="mt-6">
              <Link
                href="/products"
                className="inline-flex rounded-2xl bg-gray-900 px-6 py-3 text-sm font-semibold text-white hover:bg-black"
              >
                Mulai Belanja
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {filteredOrders.map((order) => {
              const meta = statusMeta(order.status)
              const Icon = meta.Icon
              const items = parseItems(order.items)
              const preview = items.slice(0, 2)
              const isCompleted = (order.status || "pending") === "completed"

              const expedition = order.expand?.expedition
              const template = expedition?.tracking_url_template || ""
              const resi = order.tracking_number || ""

              // Prioritas pakai URL tracking yang sudah disimpan admin di order.
              const trackingUrl = (order.tracking_url || "").trim() || (template && resi ? template.replace("{resi}", resi) : "")

              const actionConfig = getOrderAction(
                { ...order, tracking_url: trackingUrl },
                router
              )
              
              return (
                <div
                  key={order.id}
                  className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm"
                >
                  {/* Header */}
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-3">
                        {order.order_number || "Order Number"}
                      </div>
                      <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${meta.badge}`}>
                        <Icon className="h-4 w-4" />
                        {meta.label}
                      </span>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-extrabold text-gray-900">{formatCurrency(order.total)}</div>
                      <div className="text-sm text-gray-500">{paymentLabel(order.payment_method, order.payment_mode)}</div>
                    </div>
                  </div>

                  {/* Items */}
                  <div className="mt-6 space-y-4">
                    {preview.length === 0 ? (
                      <div className="text-sm text-gray-500">Item tidak tersedia.</div>
                    ) : (
                      preview.map((it, idx) => {
                        const imgUrl = !it.image
                          ? "/placeholder.png"
                          : it.image.startsWith("http")
                            ? it.image
                            : pbFile(
                                it.image_collection === "product_variants" ? "product_variants" : "products",
                                it.image_record_id ||
                                  (it.image_collection === "product_variants"
                                    ? it.variant_id || it.id || ""
                                    : it.product_id || it.id || ""),
                                it.image
                              )
                        return (
                          <div key={`${order.id}:${it.id || it.name}:${idx}`} className="flex gap-4">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={imgUrl}
                              alt={it.name || "Produk"}
                              className="h-14 w-14 rounded-2xl object-cover"
                            />

                            <div className="min-w-0 flex-1">
                              <div className="line-clamp-1 text-sm font-semibold text-gray-900">{it.name || "Produk"}</div>
                              <div className="mt-1 flex flex-wrap gap-2 text-xs text-gray-500">
                                {it.sku ? <span>SKU: {it.sku}</span> : null}
                                {typeof it.quantity === "number" ? <span>x{it.quantity}</span> : null}
                              </div>
                              <div className="mt-1 text-sm font-bold text-gray-900">{formatCurrency(it.price)}</div>
                            </div>
                          </div>
                        )
                      })
                    )}
                  </div>

                  {/* Shipping / tracking */}
                  <div className="mt-6 rounded-2xl bg-gray-50 px-4 py-3 text-sm text-gray-700">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Truck className="h-4 w-4 text-gray-500" />
                        <div className="font-semibold">
                          {order.expand?.expedition?.name
                            ? `${order.expand.expedition.name} · ${order.tracking_number || "-"}`
                            : "Kurir / resi akan muncul setelah admin memproses"}
                        </div>
                      </div>
                      {resi ? (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(resi)
                              alert("Nomor resi berhasil disalin")
                            } catch {
                              alert("Gagal menyalin nomor resi")
                            }
                          }}
                          className="inline-flex items-center rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-100"
                        >
                          Copy Resi
                        </button>
                      ) : null}
                    </div>
                    {resi ? (
                      <p className="mt-2 text-[11px] text-gray-500">
                        Catatan: saat cek tracking, biasanya diminta verifikasi 4-5 digit terakhir nomor telepon penerima.
                      </p>
                    ) : null}
                  </div>

                  {/* Actions */}
                  <div className="mt-6 flex flex-wrap gap-3">
                    <OrderActionButton action={actionConfig.primary} leftIcon={<MapPin className="h-4 w-4" />} />

                    {actionConfig.secondary ? (
                      <OrderActionButton action={actionConfig.secondary} />
                    ) : null}

                    {isCompleted && (
                      <>
                        <button
                          type="button"
                          onClick={() => router.push(`/orders/${order.id}`)}
                          className="inline-flex items-center gap-2 rounded-2xl border border-gray-200 bg-white px-5 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                        >
                          <Star className="h-4 w-4" />
                          Beri Ulasan
                        </button>

                        <button
                          type="button"
                          onClick={async () => {
                            for (const it of items) {
                              if (!it.id) continue
                              await addToCart({
                                id: it.variant_id ? `${it.product_id || it.id}::${it.variant_id}` : (it.id || ""),
                                product_id: it.product_id || (it.id || ""),
                                variant_id: it.variant_id,
                                name: it.name || "Produk",
                                sku: it.sku,
                                brand: it.brand,
                                price: Number(it.price) || 0,
                                compare_price: it.compare_price,
                                image: it.image,
                                image_collection: it.image_collection,
                                image_record_id: it.image_record_id,
                                weight: Number(it.weight) || 0,
                                quantity: Math.max(1, Number(it.quantity) || 1),
                                selected: true,
                              })
                            }
                            router.push("/cart")
                          }}
                          className="inline-flex items-center gap-2 rounded-2xl border border-gray-200 bg-white px-5 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                        >
                          ↻
                          Beli Lagi
                        </button>
                      </>
                    )}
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

export default function OrdersPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-gray-400">Loading...</div>}>
      <OrdersPageClient />
    </Suspense>
  )
}