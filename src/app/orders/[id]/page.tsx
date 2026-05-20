"use client"

import { useEffect, useState, useRef } from "react"
import { useParams, useRouter } from "next/navigation"
import { pb } from "@/lib/pocketbase"
import { useApp } from "@/context/AppContext"
import { Star } from "lucide-react"
import Link from "next/link"
import { pocketBaseAuthorizationHeader, pbFile } from "@/lib/pocketbase"
import { isOrderGatewayCheckout } from "@/lib/orderPaymentGateway"
import { formatCurrencyId as formatCurrency } from "@/lib/formatCurrency"
import { loadMidtransSnapScript, payWithMidtransSnap } from "@/lib/midtransSnapBrowser"
import { explainDokuCheckoutFailure } from "@/lib/dokuUserMessages"
import { explainMidtransSnapFailure } from "@/lib/midtransUserMessages"
import { navigateToExternalPaymentUrl } from "@/lib/browserNavigatePayment"

type OrderRecord = {
  id: string
  order_number?: string
  user_id?: string
  created: string
  items?: unknown
  status?: string
  payment_method?: string
  payment_mode?: string
  payment_status?: string
  total?: number
  unique_code?: number
  subtotal?: number
  shipping_cost?: number
  voucher_product_discount?: number
  voucher_shipping_discount?: number
  bank_name?: string
  account_number?: string
  account_holder?: string
  payment_proof?: string
  payment_verified?: boolean
}

type ParsedOrderItem = {
  id?: string
  product_id?: string
  variant_id?: string
  name?: string
  image?: string
  price?: number
  quantity?: number
}

const parseOrderItems = (raw: unknown): ParsedOrderItem[] => {
  if (!raw) return []
  if (Array.isArray(raw)) return raw as ParsedOrderItem[]
  if (typeof raw === "object") {
    try {
      const asRecord = raw as Record<string, unknown>
      if (Array.isArray(asRecord.items)) return asRecord.items as ParsedOrderItem[]
    } catch {
      return []
    }
  }
  if (typeof raw !== "string") return []
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed as ParsedOrderItem[]
  } catch {
    return []
  }
}

const resolveReviewTarget = (item?: ParsedOrderItem): { productId: string; variantId: string } => {
  if (!item) return { productId: "", variantId: "" }
  const rawId = (item.id || "").trim()
  const hasCompoundId = rawId.includes("::")
  const [idProduct, idVariant] = hasCompoundId ? rawId.split("::") : [rawId, ""]
  const productId = (item.product_id || idProduct || "").trim()
  const variantId = (item.variant_id || idVariant || "").trim()
  return { productId, variantId }
}

const resolveReviewTargetWithFallback = async (item?: ParsedOrderItem) => {
  const base = resolveReviewTarget(item)
  if (base.productId) return base
  if (!base.variantId) return base

  try {
    const variant = await pb.collection("product_variants").getOne<{ product_id?: string }>(base.variantId)
    return {
      productId: (variant.product_id || "").trim(),
      variantId: base.variantId,
    }
  } catch {
    return base
  }
}

const sumSubtotalFromItems = (items: ParsedOrderItem[]) =>
  items.reduce((acc, it) => acc + Math.max(0, Number(it.price) || 0) * Math.max(1, Number(it.quantity) || 1), 0)

/** Subtotal tampilan: kolom PB → jumlah item → perkiraan dari total (jika voucher/ongkir terbaca). */
const resolveDisplaySubtotal = (order: OrderRecord): number => {
  const pbVal = Number(order.subtotal)
  if (Number.isFinite(pbVal) && pbVal > 0) return pbVal
  const fromItems = sumSubtotalFromItems(parseOrderItems(order.items))
  if (fromItems > 0) return fromItems
  const total = Number(order.total) || 0
  const ship = Number(order.shipping_cost) || 0
  const uniq = Number(order.unique_code) || 0
  const dProd = Math.max(0, Number(order.voucher_product_discount) || 0)
  const dShip = Math.max(0, Number(order.voucher_shipping_discount) || 0)
  const derived = total - uniq - ship + dShip + dProd
  return derived > 0 ? derived : 0
}

export default function OrderDetailPage() {
  const router = useRouter()
  const routeParams = useParams()
  const orderId =
    typeof routeParams?.id === "string"
      ? routeParams.id
      : Array.isArray(routeParams?.id)
        ? routeParams.id[0] || ""
        : ""

  const { storefrontUser: user } = useApp()

  const [order, setOrder] = useState<OrderRecord | null>(null)
  const [review, setReview] = useState<{ rating: number; comment: string }>({ rating: 0, comment: "" })
  const [existingReview, setExistingReview] = useState<boolean>(false)
  const [loading, setLoading] = useState(true)
  const [accessDenied, setAccessDenied] = useState(false)
  const [proofFile, setProofFile] = useState<File | null>(null)
  const [proofUploading, setProofUploading] = useState(false)
  const [gatewayPayLoading, setGatewayPayLoading] = useState(false)
  const [payLaterNotice, setPayLaterNotice] = useState(false)
  const paymentSectionRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let isMounted = true

    const load = async () => {
      if (!orderId?.trim()) {
        if (isMounted) {
          setAccessDenied(true)
          setLoading(false)
        }
        return
      }

      if (!user?.id) {
        if (isMounted) {
          setAccessDenied(true)
          setLoading(false)
        }
        return
      }

      try {
        const orderRes = await pb.collection("orders").getOne<OrderRecord>(orderId, {
          expand: "expedition",
        })

        if (!isMounted) return

        const isAdmin = user.role === "admin"
        const isOwner = orderRes.user_id === user.id
        if (!isAdmin && !isOwner) {
          setOrder(null)
          setAccessDenied(true)
          return
        }

        setOrder(orderRes)
        // Check review is optional; do not block payment page if reviews collection/rules are not ready.
        try {
          const reviewList = await pb.collection("reviews").getList(1, 1, {
            filter: `order_id="${orderId}" && user_id="${user.id}"`,
            fields: "id",
          })
          setExistingReview((reviewList.totalItems || 0) > 0)
        } catch {
          setExistingReview(false)
        }

        setAccessDenied(false)
      } catch (err) {
        console.error("LOAD ORDER ERROR:", err)

        if (!isMounted) return
        setOrder(null)
        setAccessDenied(true)
      } finally {
        if (isMounted) {
          setLoading(false)
        }
      }
    }

    void load()

    return () => {
      isMounted = false
    }
  }, [orderId, user?.id, user?.role])

  const formatDateTime = (value?: string) => {
    if (!value) return "-"
    const d = new Date(value)
    return Number.isNaN(d.getTime()) ? "-" : d.toLocaleString("id-ID")
  }

  /** Checkout gateway: redirect atau popup pembayaran — sama seperti dari halaman checkout. */
  const handleContinueGatewayPayment = async () => {
    if (!order?.id) return
    setGatewayPayLoading(true)
    try {
      const auth = pocketBaseAuthorizationHeader()
      const rows = await pb.collection("settings").getFullList()
      const settings = rows[0] as Record<string, unknown>
      if (!settings || String(settings.payment_mode || "") !== "gateway") {
        alert("Toko tidak dalam mode gateway. Hubungi admin.")
        return
      }
      const provider = String(settings.gateway_provider || "midtrans").toLowerCase()

      if (provider === "doku") {
        const res = await fetch("/api/payment/doku/checkout-url", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(auth ? { Authorization: auth } : {}),
          },
          body: JSON.stringify({ orderId: order.id }),
        })
        const json = (await res.json().catch(() => ({}))) as { error?: string; paymentUrl?: string }
        if (!res.ok || !json.paymentUrl) {
          alert(explainDokuCheckoutFailure(json.error, res.status))
          return
        }
        navigateToExternalPaymentUrl(json.paymentUrl)
        return
      }

      if (provider === "midtrans") {
        const snapRes = await fetch("/api/payment/midtrans/snap-token", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(auth ? { Authorization: auth } : {}),
          },
          body: JSON.stringify({ orderId: order.id }),
        })
        const snapJson = (await snapRes.json().catch(() => ({}))) as {
          error?: string
          token?: string
          clientKey?: string
          snapJsUrl?: string
        }
        if (!snapRes.ok || !snapJson.token || !snapJson.clientKey || !snapJson.snapJsUrl) {
          alert(explainMidtransSnapFailure(snapJson.error))
          return
        }
        await loadMidtransSnapScript(snapJson.clientKey, snapJson.snapJsUrl)
        await payWithMidtransSnap(snapJson.token)
        const fresh = await pb.collection("orders").getOne<OrderRecord>(order.id)
        setOrder(fresh)
        router.refresh()
        return
      }

      alert("Metode pembayaran gateway untuk pesanan ini belum tersedia. Silakan hubungi toko.")
    } catch (e) {
      console.error("GATEWAY PAY ORDER DETAIL:", e)
      alert(e instanceof Error ? e.message : "Gagal membuka pembayaran")
    } finally {
      setGatewayPayLoading(false)
    }
  }

  const continueGatewayPayRef = useRef(handleContinueGatewayPayment)
  continueGatewayPayRef.current = handleContinueGatewayPayment

  useEffect(() => {
    return () => {
      const id = orderId.trim()
      if (id) sessionStorage.removeItem(`serba_gw_autopay_${id}`)
    }
  }, [orderId])

  useEffect(() => {
    if (loading || !order?.id) return
    if (typeof window === "undefined") return
    const q = new URLSearchParams(window.location.search)
    if (q.get("created") !== "1") return
    setPayLaterNotice(true)
    q.delete("created")
    const rest = q.toString()
    window.history.replaceState({}, "", `/orders/${order.id}${rest ? `?${rest}` : ""}`)
  }, [loading, order?.id])

  useEffect(() => {
    if (loading || !order?.id) return
    if (order.status === "completed") return
    if (typeof window === "undefined") return
    const q = new URLSearchParams(window.location.search)
    if (q.get("bayar") !== "1") return
    if (order.payment_method !== "manual") return
    requestAnimationFrame(() => {
      paymentSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    })
  }, [loading, order?.id, order?.payment_method, order?.status])

  /** Setelah checkout: URL `?bayar=1` membuka gateway sekali (tahan double-invoke dev + autopay ulang setelah keluar halaman). */
  useEffect(() => {
    if (loading) return
    if (!order?.id) return
    if (order.status === "completed") return
    if (!isOrderGatewayCheckout(order)) return
    if (String(order.payment_status || "").toLowerCase() === "paid") return
    if (typeof window === "undefined") return
    const q = new URLSearchParams(window.location.search)
    if (q.get("bayar") !== "1") return
    const storageKey = `serba_gw_autopay_${order.id}`
    if (sessionStorage.getItem(storageKey)) return
    sessionStorage.setItem(storageKey, "1")
    window.history.replaceState({}, "", `/orders/${order.id}`)
    queueMicrotask(() => {
      void continueGatewayPayRef.current()
    })
  }, [loading, order])

  if (loading) {
    return <div className="p-6 text-gray-400">Loading...</div>
  }

  if (accessDenied || !order) {
    return <div className="p-10 text-center text-gray-400">Pesanan tidak ditemukan atau akses ditolak</div>
  }

  if (order.status !== "completed") {
    const displaySubtotal = resolveDisplaySubtotal(order)
    const discProd = Math.max(0, Number(order.voucher_product_discount) || 0)
    const discShip = Math.max(0, Number(order.voucher_shipping_discount) || 0)
    const awaitingAdminReview =
      order.payment_method === "manual" &&
      order.payment_proof &&
      String(order.payment_status || "").toLowerCase() === "paid" &&
      !order.payment_verified
    const paymentVerified = Boolean(order.payment_verified)

    let paymentHumanNote = ""
    if (order.payment_method === "manual") {
      if (!order.payment_proof) {
        paymentHumanNote = "Silakan transfer sesuai total, lalu unggah bukti pembayaran."
      } else if (paymentVerified) {
        paymentHumanNote = "Pembayaran sudah diverifikasi admin."
      } else if (awaitingAdminReview) {
        paymentHumanNote = "Menunggu verifikasi admin atas bukti yang Anda kirim."
      }
    } else if (
      isOrderGatewayCheckout(order) &&
      String(order.payment_status || "").toLowerCase() !== "paid"
    ) {
      paymentHumanNote =
        "Satu klik tombol di bawah: Anda akan diarahkan ke halaman pembayaran aman (gateway). Selesaikan pembayaran di sana; status di toko akan terbarui setelah pembayaran dikonfirmasi."
    }

    const gatewayPaymentPending =
      isOrderGatewayCheckout(order) &&
      String(order.payment_status || "").toLowerCase() !== "paid"

    const paymentStillDue = String(order.payment_status || "").toLowerCase() !== "paid"

    return (
      <div className="mx-auto mt-10 max-w-xl space-y-4 rounded-xl bg-white p-6 shadow-md">
        <h1 className="text-xl font-bold text-slate-900">Detail Pembayaran</h1>

        {payLaterNotice && paymentStillDue ? (
          <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-950">
            <span className="font-semibold">Pesanan berhasil dibuat.</span> Anda memilih{" "}
            <span className="font-semibold">bayar nanti</span>. Selesaikan pembayaran di halaman ini kapan saja
            dengan tombol atau formulir di bawah.
          </div>
        ) : null}

        {order.payment_method === "manual" && awaitingAdminReview ? (
          <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-950">
            Bukti pembayaran sudah diterima. <span className="font-semibold">Menunggu verifikasi admin.</span>
          </div>
        ) : null}
        {order.payment_method === "manual" && paymentVerified ? (
          <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-950">
            <span className="font-semibold">Pembayaran telah diverifikasi.</span> Pesanan sedang dalam proses pengiriman.
          </div>
        ) : null}

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-800">
          <div className="border-b border-slate-200 bg-white px-4 py-3">
            <dl className="grid gap-2 sm:grid-cols-[140px_1fr]">
              <dt className="text-slate-500">No. Pesanan</dt>
              <dd className="font-semibold text-slate-900">{order.order_number || order.id}</dd>
              <dt className="text-slate-500">Tanggal</dt>
              <dd>{formatDateTime(order.created)}</dd>
              <dt className="text-slate-500">Status Pesanan</dt>
              <dd className="capitalize">{order.status || "-"}</dd>
              <dt className="text-slate-500">Status Pembayaran</dt>
              <dd className="capitalize">{order.payment_status || "pending"}</dd>
              {paymentHumanNote ? (
                <>
                  <dt className="text-slate-500">Keterangan</dt>
                  <dd className="text-slate-800">{paymentHumanNote}</dd>
                </>
              ) : null}
              <dt className="text-slate-500">Metode</dt>
              <dd className="capitalize">
                {order.payment_method === "manual"
                  ? "Transfer bank (manual)"
                  : isOrderGatewayCheckout(order)
                    ? "Pembayaran online (gateway)"
                    : order.payment_method || "-"}
              </dd>
            </dl>
          </div>
          <div className="space-y-0 divide-y divide-slate-200 px-4 py-3">
            <div className="flex items-center justify-between py-2 first:pt-0">
              <span className="text-slate-600">Subtotal produk</span>
              <span className="font-semibold tabular-nums">{formatCurrency(displaySubtotal)}</span>
            </div>
            {discProd > 0 ? (
              <div className="flex items-center justify-between py-2 text-emerald-700">
                <span>Diskon voucher (produk)</span>
                <span className="font-semibold tabular-nums">{formatCurrency(-discProd)}</span>
              </div>
            ) : null}
            <div className="flex items-center justify-between py-2">
              <span className="text-slate-600">Ongkir</span>
              <span className="font-semibold tabular-nums">{formatCurrency(order.shipping_cost)}</span>
            </div>
            {discShip > 0 ? (
              <div className="flex items-center justify-between py-2 text-emerald-700">
                <span>Subsidi ongkir voucher</span>
                <span className="font-semibold tabular-nums">{formatCurrency(-discShip)}</span>
              </div>
            ) : null}
            <div className="flex items-center justify-between py-2">
              <span className="text-slate-600">Kode unik</span>
              <span className="font-semibold tabular-nums">{formatCurrency(order.unique_code)}</span>
            </div>
            <div className="flex items-center justify-between border-t border-slate-300 bg-white py-3 -mx-4 px-4">
              <span className="text-base font-bold text-slate-900">Total bayar</span>
              <span className="text-lg font-extrabold tabular-nums text-slate-900">{formatCurrency(order.total)}</span>
            </div>
          </div>
        </div>
        {order.payment_method === "manual" ? (
          <div ref={paymentSectionRef} className="space-y-4">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
              <p className="font-semibold">Transfer ke rekening berikut:</p>
              <p className="mt-1">Bank: {order.bank_name || "-"}</p>
              <p>No. Rekening: {order.account_number || "-"}</p>
              <p>Atas Nama: {order.account_holder || "-"}</p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-800">
              <p className="font-semibold">Upload bukti pembayaran</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Unggah bukti transfer. Setelah berhasil diunggah, pembayaran dianggap <b>paid</b> dan akan{" "}
                <b>diverifikasi oleh admin</b>. Pesanan baru diproses setelah pembayaran terverifikasi.
              </p>
              {order.payment_proof ? (
                <div className="mt-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={pbFile("orders", order.id, order.payment_proof)}
                    alt="Bukti pembayaran"
                    className="max-h-64 rounded-lg border border-slate-200 object-contain"
                  />
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">
                    Bukti pembayaran sudah terunggah.
                    {paymentVerified ? (
                      <span className="mt-1 block font-semibold text-emerald-700">Admin telah memverifikasi pembayaran ini.</span>
                    ) : (
                      <span className="mt-1 block font-semibold text-amber-800">Menunggu verifikasi admin.</span>
                    )}
                  </p>
                </div>
              ) : (
                <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                  Belum ada bukti. Silakan unggah setelah Anda mentransfer sesuai total di atas.
                </p>
              )}
              {paymentVerified ? (
                <p className="mt-2 text-xs text-slate-500">Unggah ulang bukti dinonaktifkan karena pembayaran sudah diverifikasi.</p>
              ) : null}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                  className="text-xs disabled:opacity-50"
                  disabled={paymentVerified}
                />
                <button
                  type="button"
                  disabled={!proofFile || proofUploading || paymentVerified}
                  onClick={async () => {
                    if (!proofFile) return
                    setProofUploading(true)
                    try {
                      const body = new FormData()
                      body.append("payment_proof", proofFile)
                      const auth = pocketBaseAuthorizationHeader()
                      const res = await fetch(`/api/orders/${order.id}/payment-proof`, {
                        method: "POST",
                        headers: auth ? { Authorization: auth } : undefined,
                        body,
                      })
                      const json = (await res.json()) as { error?: string }
                      if (!res.ok) {
                        throw new Error(json.error || "Gagal upload")
                      }
                      const fresh = await pb.collection("orders").getOne<OrderRecord>(order.id)
                      setOrder(fresh)
                      setProofFile(null)
                      alert("Bukti pembayaran berhasil diupload")
                    } catch (err) {
                      console.error("UPLOAD PROOF CLIENT ERROR:", err)
                      alert(err instanceof Error ? err.message : "Gagal upload bukti pembayaran")
                    } finally {
                      setProofUploading(false)
                    }
                  }}
                  className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {proofUploading ? "Mengupload..." : "Upload Bukti"}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
            <p className="font-semibold text-amber-900">Bayar via gateway</p>
            <p className="mt-2 text-xs leading-relaxed text-amber-900/90">
              Setelah klik, Anda akan dibawa ke halaman atau jendela pembayaran gateway (misalnya tab baru atau popup di situs ini). Ikuti petunjuk di sana hingga selesai — Anda tidak perlu mencari tautan bayar sendiri. Jika baru dari checkout, pembayaran bisa terbuka otomatis.
            </p>
            {gatewayPaymentPending ? (
              <button
                type="button"
                disabled={gatewayPayLoading}
                onClick={() => void handleContinueGatewayPayment()}
                className="mt-4 w-full rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-black disabled:opacity-60"
              >
                {gatewayPayLoading ? "Membuka pembayaran…" : "Bayar sekarang"}
              </button>
            ) : (
              <p className="mt-3 text-xs font-medium text-amber-800">Pembayaran sudah tercatat atau tidak perlu lanjut bayar.</p>
            )}
          </div>
        )}
        <div className="flex gap-2">
          <Link
            href="/orders"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Kembali ke Riwayat Pesanan
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto mt-10 max-w-xl space-y-4 rounded-xl bg-white p-6 shadow">
      <h1 className="text-xl font-bold">Beri Ulasan</h1>

      {!existingReview ? (
        <div className="space-y-3 rounded-lg border bg-gray-50 p-4">
          <h2 className="text-lg font-bold">Beri Ulasan</h2>
          <div className="flex items-center gap-2">
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setReview((prev) => ({ ...prev, rating: value }))}
                className="rounded-md p-1"
                aria-label={`Pilih rating ${value}`}
              >
                <Star
                  className={`h-6 w-6 ${
                    value <= review.rating ? "fill-amber-400 text-amber-400" : "text-gray-300"
                  }`}
                />
              </button>
            ))}
            <span className="text-sm text-gray-600">{review.rating}/5</span>
          </div>
          <textarea
            placeholder="Komentar"
            value={review.comment}
            onChange={(e) => setReview({ ...review, comment: e.target.value })}
            className="w-full rounded border p-2"
          />
          <button
            type="button"
            onClick={async () => {
              if (!review || review.rating < 1) {
                alert("Pilih bintang rating dulu")
                return
              }
              try {
                const firstItem = parseOrderItems(order.items)[0]
                const { productId, variantId } = await resolveReviewTargetWithFallback(firstItem)

                const authHdr = pocketBaseAuthorizationHeader()
                const res = await fetch(`/api/orders/${order.id}/review`, {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                    ...(authHdr ? { Authorization: authHdr } : {}),
                  },
                  body: JSON.stringify({
                    rating: review.rating,
                    comment: review.comment,
                    product_id: productId,
                    variant_id: variantId,
                  }),
                })
                const data = (await res.json()) as { error?: string }
                if (!res.ok) {
                  alert(data.error || "Gagal menyimpan ulasan")
                  return
                }

                alert("Ulasan berhasil dikirim")
                setReview({ rating: 0, comment: "" })
                setExistingReview(true)
              } catch (err) {
                console.error("REVIEW ERROR:", err)
                alert("Gagal menyimpan ulasan")
              }
            }}
            className="rounded bg-blue-500 px-4 py-2 text-white"
          >
            Simpan Ulasan
          </button>
        </div>
      ) : (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <p className="font-semibold">Ulasan sudah dikirim.</p>
          <p className="mt-1">Terima kasih, ulasan Anda menunggu moderasi admin.</p>
          <Link
            href="/orders"
            className="mt-3 inline-flex rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
          >
            Kembali ke Riwayat Pesanan
          </Link>
        </div>
      )}

    </div>
  )
}
