"use client"

import { useEffect, useMemo, useState } from "react"
import { useSearchParams } from "next/navigation"
import { pb } from "@/lib/pocketbase"
import { Download, Eye, Printer, Truck } from "lucide-react"
import type { Expedition } from "@/lib/expeditions"
import { buildTrackingUrl } from "@/lib/expeditions"
import { createUserNotification } from "@/lib/notifications"
import { formatAdminOrderAddressBlock } from "@/lib/userAddressForm"
import {
  hasVoucherDiscounts,
  parseVoucherUsageRows,
  resolveOrderSubtotalBarang,
  shippingBreakdown,
  sumItemsLineSubtotal,
} from "@/lib/orderFinancials"
import { formatCurrencyId as formatCurrency } from "@/lib/formatCurrency"
import { resolveDokuKeys, resolveMidtransKeys } from "@/lib/gatewaySettings"
import { printShippingLabelForOrder } from "@/lib/shippingLabelOrder"
import { tryRecordAffiliateCommissionsForOrder } from "@/lib/affiliateCommissions"
import { releaseStockReservationsForOrder } from "@/lib/stockReservation"

type OrderStatus = "pending" | "processing" | "shipped" | "completed" | "cancelled"
type PaymentStatus = "pending" | "paid" | "checking" | "waiting_verification"

type OrderItem = {
  id?: string
  product_id?: string
  variant_id?: string
  name?: string
  sku?: string
  price?: number
  quantity?: number
}

type ProductLookup = {
  id: string
  sku?: string
  name_id?: string
  name_en?: string
}

type AdminOrder = {
  id: string
  user_id?: string
  order_number?: string
  name?: string
  email?: string
  phone?: string
  address?: string
  city?: string
  province?: string
  postal_code?: string
  created: string
  updated?: string
  items?: string | OrderItem[] | null
  total?: number
  subtotal?: number
  shipping_cost?: number
  // PB orders schema
  service?: string
  total_weight?: number
  unique_code?: number
  status?: OrderStatus
  stock_applied?: boolean
  payment_status?: PaymentStatus
  payment_proof?: string
  payment_verified?: boolean
  payment_method?: string
  payment_mode?: string
  /** Provider gateway saat checkout: midtrans | doku (field opsional di PB). */
  payment_gateway?: string
  /** Client ID / Client Key merchant saat checkout — snapshot, tidak ikut ganti pengaturan admin. */
  payment_gateway_client_id?: string
  /** Referensi mitra: Midtrans transaction_id / DOKU original_request_id, dll. (field opsional). */
  payment_external_ref?: string
  bank_name?: string
  account_number?: string
  account_holder?: string
  tracking_number?: string
  tracking_url?: string
  buyer_note?: string
  note?: string
  affiliate_profile?: string
  affiliate_referral_code?: string
  expedition?: string
  voucher_id?: string
  voucher_code?: string
  voucher_codes?: string
  voucher_title?: string
  voucher_type?: string
  voucher_discount?: number
  voucher_product_discount?: number
  voucher_shipping_discount?: number
  expand?: {
    expedition?: ExpeditionOption
  }
}

type ExpeditionOption = Pick<Expedition, "id" | "name" | "tracking_url_template" | "logo" | "is_active"> & {
  tracking_url_template?: string
  logo?: string
}

const FILTER_OPTIONS: { label: string; value: OrderStatus | "all" }[] = [
  { label: "Semua", value: "all" },
  { label: "Menunggu", value: "pending" },
  { label: "Diproses", value: "processing" },
  { label: "Dikirim", value: "shipped" },
  { label: "Selesai", value: "completed" },
  { label: "Dibatalkan", value: "cancelled" },
]

const SHIPPING_OPTIONS: { label: string; value: OrderStatus }[] = [
  { label: "Dikirim", value: "shipped" },
  { label: "Selesai", value: "completed" },
]

export default function AdminOrdersPage() {
  const searchParams = useSearchParams()
  const [orders, setOrders] = useState<AdminOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [debugInfo, setDebugInfo] = useState<string | null>(null)
  const [search, setSearch] = useState(() => searchParams.get("search")?.trim() || "")
  const [filterStatus, setFilterStatus] = useState<OrderStatus | "all">("all")
  const [filterYear, setFilterYear] = useState<string>("all")
  const [filterMonth, setFilterMonth] = useState<string>("all")
  const [dateFrom, setDateFrom] = useState("")
  const [dateTo, setDateTo] = useState("")
  const [exporting, setExporting] = useState(false)
  const [selectedOrder, setSelectedOrder] = useState<AdminOrder | null>(null)
  const [updateOrder, setUpdateOrder] = useState<AdminOrder | null>(null)
  const [resi, setResi] = useState("")
  const [shippingStatus, setShippingStatus] = useState<OrderStatus>("shipped")
  const [skuLookup, setSkuLookup] = useState<Record<string, string>>({})

  const [expeditions, setExpeditions] = useState<ExpeditionOption[]>([])
  const [selectedExpeditionId, setSelectedExpeditionId] = useState<string | null>(null)

  /** Ringkas panel gateway: nama provider + ID merchant (utama: snapshot di pesanan). */
  const [shopGatewayBrief, setShopGatewayBrief] = useState<{
    name: string
    clientId?: string
    clientLabel?: string
    fromOrderSnapshot?: boolean
  } | null>(null)

  const loadExpeditions = async () => {
    try {
      const res = await pb.collection("expeditions").getFullList<ExpeditionOption>({
        sort: "-is_active,name",
      })
      setExpeditions(res || [])
    } catch (err) {
      console.warn("LOAD EXPEDITIONS FAILED:", err)
      setExpeditions([])
    }
  }

  const resetShippingForm = () => {
    setUpdateOrder(null)
    setResi("")
    setSelectedExpeditionId(null)
    setShippingStatus("shipped")
  }

  const parseItems = (raw: AdminOrder["items"]): OrderItem[] => {
    if (!raw) return []

    if (typeof raw === "string") {
      try {
        const parsed = JSON.parse(raw) as unknown
        return Array.isArray(parsed) ? (parsed as OrderItem[]) : []
      } catch {
        return []
      }
    }

    return Array.isArray(raw) ? raw : []
  }

  const applyOrderCompletionEffects = async (orderId: string, force = false) => {
    const currentOrder = await pb.collection("orders").getOne<AdminOrder>(orderId)
    if (currentOrder.stock_applied && !force) return

    await releaseStockReservationsForOrder(pb, orderId, "consumed")

    const items = parseItems(currentOrder.items)
    for (const item of items) {
      const qty = Math.max(1, Number(item.quantity) || 1)
      const variantId = item.variant_id?.trim()
      const productId = item.product_id?.trim() || item.id?.trim()

      if (variantId) {
        const variant = await pb.collection("product_variants").getOne<{ id: string; product_id?: string; stock?: number; sold?: number }>(variantId)
        const nextStock = Math.max(0, (Number(variant.stock) || 0) - qty)
        await pb.collection("product_variants").update(variantId, {
          stock: nextStock,
          sold: Math.max(0, Number(variant.sold) || 0) + qty,
        })
        if (variant.product_id) {
          const parent = await pb.collection("products").getOne<{ sold?: number }>(variant.product_id)
          await pb.collection("products").update(variant.product_id, {
            sold: Math.max(0, Number(parent.sold) || 0) + qty,
          })
        }
        continue
      }

      if (!productId) continue
      const product = await pb.collection("products").getOne<{ stock?: number; sold?: number }>(productId)
      await pb.collection("products").update(productId, {
        stock: Math.max(0, (Number(product.stock) || 0) - qty),
        sold: Math.max(0, Number(product.sold) || 0) + qty,
      })
    }

    await pb.collection("orders").update(orderId, { stock_applied: true })

    await tryRecordAffiliateCommissionsForOrder(pb, orderId, "order-completed")
  }

  const handleResyncStockSold = async (order: AdminOrder) => {
    if (String(order.status || "").toLowerCase() !== "completed") {
      alert("Re-sync hanya untuk order status completed")
      return
    }
    const ok = confirm(
      "Jalankan re-sync stok/sold untuk order ini? Gunakan hanya jika data sebelumnya belum sinkron."
    )
    if (!ok) return
    try {
      await applyOrderCompletionEffects(order.id, true)
      await loadOrders()
      const fresh = await pb.collection("orders").getOne<AdminOrder>(order.id, { expand: "expedition" })
      setSelectedOrder(fresh)
      alert("Re-sync stok/sold berhasil")
    } catch (err) {
      console.error("RESYNC STOCK SOLD ERROR:", err)
      alert("Gagal re-sync stok/sold")
    }
  }

  const formatInvoice = (order: AdminOrder) => {
    return order.order_number?.trim() || order.id
  }

  const formatDate = (date: string) => new Date(date).toLocaleString("id-ID")
  const formatShippingService = (service?: string) => (service ? service.replaceAll("_", " ") : "-")
  const formatDateInput = (date: Date) => {
    const y = date.getFullYear()
    const m = String(date.getMonth() + 1).padStart(2, "0")
    const d = String(date.getDate()).padStart(2, "0")
    return `${y}-${m}-${d}`
  }
  const parseDateStart = (value: string) => {
    if (!value) return null
    const d = new Date(`${value}T00:00:00`)
    return Number.isNaN(d.getTime()) ? null : d
  }
  const parseDateEnd = (value: string) => {
    if (!value) return null
    const d = new Date(`${value}T23:59:59.999`)
    return Number.isNaN(d.getTime()) ? null : d
  }
  const escapeExcelCell = (value: string) => {
    if (/^[=+\-@]/.test(value)) return `'${value}`
    return value
  }

  const getServiceLabel = (order: AdminOrder) => formatShippingService(order.service)
  const getCourierLabel = (order: AdminOrder) =>
    order.expand?.expedition?.name?.trim() ? order.expand.expedition.name : "-"

  const getPaymentInfo = (order: AdminOrder) => {
    if (order.payment_verified) {
      return {
        label: "Pembayaran terverifikasi",
        note: `Diverifikasi / diupdate pada ${formatDate(order.updated || order.created)}`,
        tone: "bg-green-50 border-green-200 text-green-700",
      }
    }

    if (order.payment_status === "paid") {
      return {
        label: "Sudah dibayar",
        note: `Menunggu verifikasi admin sejak ${formatDate(order.updated || order.created)}`,
        tone: "bg-yellow-50 border-yellow-200 text-yellow-700",
      }
    }

    return {
      label: "Belum dibayar",
      note: `Status terakhir tercatat ${formatDate(order.created)}`,
      tone: "bg-gray-50 border-gray-200 text-gray-600",
    }
  }

  const isGatewayOrder = (order: AdminOrder) => {
    const mode = String(order.payment_mode || "").toLowerCase()
    const method = String(order.payment_method || "").toLowerCase()
    return mode === "gateway" || method === "gateway"
  }

  const isManualTransferOrder = (order: AdminOrder) => {
    const m = String(order.payment_method || "").toLowerCase()
    const mode = String(order.payment_mode || "").toLowerCase()
    return m === "manual" || mode === "manual"
  }

  const getStatusBadge = (status?: OrderStatus) => {
    switch (status) {
      case "processing":
        return "bg-blue-100 text-blue-700"
      case "shipped":
        return "bg-purple-100 text-purple-700"
      case "completed":
        return "bg-green-100 text-green-700"
      case "cancelled":
        return "bg-red-100 text-red-700"
      default:
        return "bg-gray-100 text-gray-600"
    }
  }

  const getPaymentBadge = (status?: PaymentStatus) => {
    switch (status) {
      case "paid":
        return "bg-green-100 text-green-700"
      case "pending":
        return "bg-yellow-100 text-yellow-700"
      case "checking":
      case "waiting_verification":
        return "bg-red-100 text-red-700"
      default:
        return "bg-gray-100 text-gray-600"
    }
  }

  const loadOrders = async () => {
    setLoading(true)
    setLoadError(null)
    setDebugInfo(null)

    try {
      // Preferred: expand user info.
      const res = await pb.collection("orders").getFullList<AdminOrder>({
        sort: "-created",
        expand: "expedition",
      })
      setOrders(res || [])

      // Extra debug: check list response (totalItems) and show baseUrl.
      try {
        const list = await pb.collection("orders").getList<AdminOrder>(1, 1, { sort: "-created" })
        setDebugInfo(
          `PB=${pb.baseUrl} | expandOK=yes | totalItems=${list.totalItems} | firstItem=${list.items?.[0]?.id || "-"}`
        )
      } catch {
        setDebugInfo(`PB=${pb.baseUrl} | expandOK=yes | getList(1,1) failed`)
      }

      return
    } catch (err) {
      // If users collection rules block expand(user_id), PocketBase can fail the whole request.
      // Fallback: load orders without expand so admin still sees the order list.
      console.warn("LOAD ORDERS WITH EXPAND FAILED, RETRY WITHOUT EXPAND:", err)
      try {
        const res = await pb.collection("orders").getFullList<AdminOrder>({
          sort: "-created",
        })
        setOrders(res || [])
        setLoadError("Expand user_id gagal karena rules users. Data pesanan tetap ditampilkan tanpa expand.")

        try {
          const list = await pb.collection("orders").getList<AdminOrder>(1, 1, { sort: "-created" })
          setDebugInfo(
            `PB=${pb.baseUrl} | expandOK=no | totalItems=${list.totalItems} | firstItem=${list.items?.[0]?.id || "-"}`
          )
        } catch {
          setDebugInfo(`PB=${pb.baseUrl} | expandOK=no | getList(1,1) failed`)
        }

        return
      } catch (err2) {
        console.error("LOAD ORDERS ERROR:", err2)
        setOrders([])
        setLoadError("Gagal memuat data pesanan. Cek API Rules / login admin / koneksi PocketBase.")
        setDebugInfo(`PB=${pb.baseUrl} | expandOK=no | getList(1,1) failed`)
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadOrders()
    void loadExpeditions()
  }, [])

  useEffect(() => {
    const q = searchParams.get("search")?.trim() || ""
    setSearch(q)
  }, [searchParams])

  useEffect(() => {
    if (!selectedOrder) {
      setShopGatewayBrief(null)
      return
    }
    const mode = String(selectedOrder.payment_mode || "").toLowerCase()
    const method = String(selectedOrder.payment_method || "").toLowerCase()
    const isGw = mode === "gateway" || method === "gateway"
    if (!isGw) {
      setShopGatewayBrief(null)
      return
    }
    const gatewayDisplayName = (prov: string) =>
      prov === "doku" ? "DOKU" : prov === "midtrans" ? "Midtrans" : prov ? prov.toUpperCase() : "Gateway"

    const gatewayClientLabel = (prov: string) => (prov === "midtrans" ? "Client Key" : "Client ID")

    const orderProv = String(selectedOrder.payment_gateway || "").trim().toLowerCase()
    const orderSnapshot = String(selectedOrder.payment_gateway_client_id || "").trim()

    if (orderProv && orderSnapshot) {
      setShopGatewayBrief({
        name: gatewayDisplayName(orderProv),
        clientId: orderSnapshot,
        clientLabel: gatewayClientLabel(orderProv),
        fromOrderSnapshot: true,
      })
      return
    }

    let cancelled = false
    void (async () => {
      try {
        const s = await pb.collection("settings").getFirstListItem<Record<string, unknown>>("id != ''")
        if (cancelled) return
        const fromSettings = String(s.gateway_provider || "").trim().toLowerCase()
        const prov = orderProv || fromSettings
        const name = gatewayDisplayName(prov)
        let clientId = orderSnapshot || undefined
        if (!clientId && prov === "doku") {
          clientId = resolveDokuKeys(s).clientId || undefined
        } else if (!clientId && prov === "midtrans") {
          clientId = resolveMidtransKeys(s).clientKey || undefined
        }
        setShopGatewayBrief({
          name,
          clientId,
          clientLabel: prov ? gatewayClientLabel(prov) : undefined,
          fromOrderSnapshot: false,
        })
      } catch {
        if (cancelled) return
        const name = gatewayDisplayName(orderProv)
        setShopGatewayBrief({
          name,
          clientId: orderSnapshot || undefined,
          clientLabel: orderProv ? gatewayClientLabel(orderProv) : undefined,
          fromOrderSnapshot: Boolean(orderSnapshot),
        })
      }
    })()
    return () => {
      cancelled = true
    }
  }, [selectedOrder])

  const authRecord = pb.authStore.record as unknown as { id?: string; role?: string } | null
  const authModel = pb.authStore.model as unknown as { id?: string; role?: string } | null
  const authRole = authRecord?.role ?? authModel?.role ?? "-"
  const authUserId = authRecord?.id ?? authModel?.id ?? "-"

  const availableYears = useMemo(() => {
    const years = new Set<string>()
    for (const order of orders) {
      const d = new Date(order.created)
      if (!Number.isNaN(d.getTime())) years.add(String(d.getFullYear()))
    }
    return Array.from(years).sort((a, b) => Number(b) - Number(a))
  }, [orders])

  const filtered = orders.filter((order) => {
    const matchSearch = `${order.name || ""} ${order.email || ""} ${order.id}`
      .toLowerCase()
      .includes(search.toLowerCase())
    if (!matchSearch) return false

    if (filterStatus !== "all" && order.status !== filterStatus) return false

    const createdAt = new Date(order.created)
    if (Number.isNaN(createdAt.getTime())) return false

    if (filterYear !== "all" && createdAt.getFullYear() !== Number(filterYear)) return false
    if (filterMonth !== "all" && createdAt.getMonth() + 1 !== Number(filterMonth)) return false

    const from = parseDateStart(dateFrom)
    if (from && createdAt < from) return false

    const to = parseDateEnd(dateTo)
    if (to && createdAt > to) return false

    return true
  })

  const handleExportExcel = async () => {
    if (filtered.length === 0) {
      alert("Tidak ada data pesanan sesuai filter untuk diexport.")
      return
    }

    setExporting(true)
    try {
      const ExcelJS = await import("exceljs")
      const exportAt = new Date()
      const idDate = exportAt.toLocaleString("sv-SE").replace(" ", "_").replaceAll(":", "-")

      const itemRowsByOrder = filtered.map((order) => ({ order, items: parseItems(order.items) }))

      const missingProductIds = new Set<string>()
      for (const row of itemRowsByOrder) {
        for (const item of row.items) {
          if (!item.sku && item.product_id?.trim()) missingProductIds.add(item.product_id.trim())
        }
      }

      const skuByProductId: Record<string, string> = {}
      if (missingProductIds.size > 0) {
        const products = await Promise.all(
          Array.from(missingProductIds).map((id) =>
            pb.collection("products").getOne<{ id: string; sku?: string }>(id, { fields: "id,sku" }),
          ),
        )
        for (const p of products) {
          skuByProductId[p.id] = p.sku || "-"
        }
      }

      const orderSheetRows = filtered.map((order, idx) => {
        const addressFull = [order.address, order.city, order.province, order.postal_code]
          .map((x) => String(x || "").trim())
          .filter(Boolean)
          .join(", ")
        return {
          No: idx + 1,
          "Invoice / Order ID": escapeExcelCell(formatInvoice(order)),
          "Tanggal Pesan": formatDate(order.created),
          "Status Pesanan": order.status || "-",
          "Status Pembayaran": order.payment_status || "-",
          Pembeli: escapeExcelCell(order.name || "-"),
          Email: escapeExcelCell(order.email || "-"),
          Telepon: escapeExcelCell(order.phone || "-"),
          "Alamat Lengkap Pengiriman": escapeExcelCell(addressFull || "-"),
          Kurir: escapeExcelCell(getCourierLabel(order)),
          Layanan: escapeExcelCell(getServiceLabel(order)),
          Resi: escapeExcelCell(order.tracking_number || "-"),
          "Metode Bayar": escapeExcelCell(order.payment_method || "-"),
          "Subtotal Barang": Number(order.subtotal) || 0,
          Ongkir: Number(order.shipping_cost) || 0,
          "Kode Unik": Number(order.unique_code) || 0,
          "Total Akhir": Number(order.total) || 0,
          "Catatan Pembeli": escapeExcelCell(order.buyer_note || "-"),
          "Catatan Admin": escapeExcelCell(order.note || "-"),
        }
      })

      const itemSheetRows = itemRowsByOrder.flatMap(({ order, items }) => {
        if (items.length === 0) {
          return [
            {
              "Invoice / Order ID": escapeExcelCell(formatInvoice(order)),
              "Tanggal Pesan": formatDate(order.created),
              Pembeli: escapeExcelCell(order.name || "-"),
              "Nama Produk": "-",
              SKU: "-",
              Qty: 0,
              "Harga Satuan": 0,
              Subtotal: 0,
            },
          ]
        }
        return items.map((item) => {
          const qty = Number(item.quantity) || 0
          const unitPrice = Number(item.price) || 0
          const resolvedSku =
            String(item.sku || "").trim() ||
            (item.product_id ? skuByProductId[item.product_id] : undefined) ||
            "-"
          return {
            "Invoice / Order ID": escapeExcelCell(formatInvoice(order)),
            "Tanggal Pesan": formatDate(order.created),
            Pembeli: escapeExcelCell(order.name || "-"),
            "Nama Produk": escapeExcelCell(item.name || "-"),
            SKU: escapeExcelCell(resolvedSku),
            Qty: qty,
            "Harga Satuan": unitPrice,
            Subtotal: qty * unitPrice,
          }
        })
      })

      const wb = new ExcelJS.Workbook()
      wb.creator = "SERBADIGITAL.ID"
      wb.created = new Date()

      const wsOrder = wb.addWorksheet("Penjualan")
      wsOrder.columns = [
        { header: "No", key: "No", width: 6 },
        { header: "Invoice / Order ID", key: "Invoice / Order ID", width: 24 },
        { header: "Tanggal Pesan", key: "Tanggal Pesan", width: 22 },
        { header: "Status Pesanan", key: "Status Pesanan", width: 16 },
        { header: "Status Pembayaran", key: "Status Pembayaran", width: 18 },
        { header: "Pembeli", key: "Pembeli", width: 22 },
        { header: "Email", key: "Email", width: 28 },
        { header: "Telepon", key: "Telepon", width: 18 },
        { header: "Alamat Lengkap Pengiriman", key: "Alamat Lengkap Pengiriman", width: 52 },
        { header: "Kurir", key: "Kurir", width: 16 },
        { header: "Layanan", key: "Layanan", width: 18 },
        { header: "Resi", key: "Resi", width: 20 },
        { header: "Metode Bayar", key: "Metode Bayar", width: 16 },
        { header: "Subtotal Barang", key: "Subtotal Barang", width: 15 },
        { header: "Ongkir", key: "Ongkir", width: 12 },
        { header: "Kode Unik", key: "Kode Unik", width: 12 },
        { header: "Total Akhir", key: "Total Akhir", width: 15 },
        { header: "Catatan Pembeli", key: "Catatan Pembeli", width: 28 },
        { header: "Catatan Admin", key: "Catatan Admin", width: 28 },
      ]
      wsOrder.addRows(orderSheetRows)

      const wsItems = wb.addWorksheet("Item Pesanan")
      wsItems.columns = [
        { header: "Invoice / Order ID", key: "Invoice / Order ID", width: 24 },
        { header: "Tanggal Pesan", key: "Tanggal Pesan", width: 22 },
        { header: "Pembeli", key: "Pembeli", width: 22 },
        { header: "Nama Produk", key: "Nama Produk", width: 42 },
        { header: "SKU", key: "SKU", width: 20 },
        { header: "Qty", key: "Qty", width: 8 },
        { header: "Harga Satuan", key: "Harga Satuan", width: 14 },
        { header: "Subtotal", key: "Subtotal", width: 14 },
      ]
      wsItems.addRows(itemSheetRows)

      for (const ws of [wsOrder, wsItems]) {
        const header = ws.getRow(1)
        header.font = { bold: true }
        header.alignment = { vertical: "middle", horizontal: "left" }
      }

      const buffer = await wb.xlsx.writeBuffer()
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      })
      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download = `penjualan_${idDate}.xlsx`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    } catch (err) {
      console.error("EXPORT EXCEL ERROR:", err)
      alert("Export Excel gagal. Coba lagi.")
    } finally {
      setExporting(false)
    }
  }

  const countStatus = (status: OrderStatus | "all") => {
    if (status === "all") return orders.length
    return orders.filter((order) => order.status === status).length
  }

  const selectedOrderItems = useMemo(
    () => (selectedOrder ? parseItems(selectedOrder.items) : []),
    [selectedOrder]
  )
  const selectedOrderItemSignature = useMemo(
    () => selectedOrderItems.map((item) => `${item.id || item.name || "item"}:${item.sku || ""}`).join("|"),
    [selectedOrderItems]
  )
  const selectedOrderDisplayItems = selectedOrderItems.map((item) => ({
    ...item,
    sku:
      item.sku ||
      (item.id ? skuLookup[item.id] : undefined) ||
      (item.name ? skuLookup[`name:${item.name.toLowerCase()}`] : undefined) ||
      "-",
  }))

  const selectedOrderFinance = useMemo(() => {
    if (!selectedOrder) return null
    const linesSum = sumItemsLineSubtotal(selectedOrderItems)
    const subtotalBarang = resolveOrderSubtotalBarang(selectedOrder, linesSum)
    const shipping = shippingBreakdown(selectedOrder)
    const voucherRows = parseVoucherUsageRows(selectedOrder)
    const discProd = Math.max(0, Number(selectedOrder.voucher_product_discount) || 0)
    const discShip = Math.max(0, Number(selectedOrder.voucher_shipping_discount) || 0)
    const discTotalRecorded = Math.max(0, Number(selectedOrder.voucher_discount) || 0)
    return {
      subtotalBarang,
      shipping,
      voucherRows,
      discProd,
      discShip,
      discTotalRecorded,
      showVoucherBlock: voucherRows.length > 0 || hasVoucherDiscounts(selectedOrder),
    }
  }, [selectedOrder, selectedOrderItems])

  useEffect(() => {
    const missingIds = selectedOrderItems
      .filter((item) => item.id && !item.sku)
      .map((item) => item.id as string)
    const missingNames = selectedOrderItems
      .filter((item) => !item.sku && item.name)
      .map((item) => item.name as string)

    if (missingIds.length === 0 && missingNames.length === 0) {
      setSkuLookup({})
      return
    }

    const loadSkus = async () => {
      try {
        const productsById = missingIds.length
          ? await Promise.all(
              [...new Set(missingIds)].map((id) => pb.collection("products").getOne<ProductLookup>(id))
            )
          : []
        const productsByName = missingNames.length
          ? await pb.collection("products").getFullList<ProductLookup>({
              fields: "id,sku,name_id,name_en",
            })
          : []
        const results = [...productsById, ...productsByName]

        const mapped = results.reduce<Record<string, string>>((acc, product) => {
          const sku = product.sku || "-"
          acc[product.id] = sku

          if (product.name_id) {
            acc[`name:${product.name_id.toLowerCase()}`] = sku
          }

          if (product.name_en) {
            acc[`name:${product.name_en.toLowerCase()}`] = sku
          }

          return acc
        }, {})

        setSkuLookup(mapped)
      } catch (err) {
        console.error("LOAD SKU LOOKUP ERROR:", err)
        setSkuLookup({})
      }
    }

    void loadSkus()
  }, [selectedOrderItemSignature, selectedOrderItems])

  const openShippingModal = (order: AdminOrder) => {
    setUpdateOrder(order)
    setResi(order.tracking_number || "")
    
    setSelectedExpeditionId(order.expedition || null)

    setShippingStatus(
      order.status === "completed"
        ? "completed"
        : "shipped"
    )
  }

  const handleUpdate = async () => {
    if (!updateOrder) return
    if (!resi.trim()) return alert("Nomor resi wajib diisi")

    const selectedExpedition = selectedExpeditionId
      ? expeditions.find((x) => x.id === selectedExpeditionId) || null
      : null

    const expeditionToUse = selectedExpedition

    // Expedition relation is required for tracking URL
    if (!expeditionToUse?.id) return alert("Wajib pilih ekspedisi")

    const template = expeditionToUse?.tracking_url_template?.trim() || ""

    console.log("DEBUG TEMPLATE:", template)
    console.log("DEBUG RESI:", resi)

    const nextTrackingUrl = template && resi.trim() ? buildTrackingUrl(template, resi.trim()) : ""

    console.log("DEBUG FINAL URL:", nextTrackingUrl)

    try {
      await pb.collection("orders").update(updateOrder.id, {
        tracking_number: resi.trim(),
        tracking_url: nextTrackingUrl,
        expedition: expeditionToUse.id,
        status: shippingStatus,
      })
      if (updateOrder.user_id?.trim()) {
        await createUserNotification({
          user_id: updateOrder.user_id.trim(),
          title: "Update Pengiriman Pesanan",
          message: `Status pesanan ${formatInvoice(updateOrder)} sekarang: ${shippingStatus.toUpperCase()}.`,
          type: "shipping",
          link: `/orders/${updateOrder.id}`,
        })
      }

      const emailAction = shippingStatus === "shipped" ? "order-shipped"
        : shippingStatus === "completed" ? "order-delivered"
        : null
      if (emailAction) {
        void fetch("/api/email/send-order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderId: updateOrder.id,
            action: emailAction,
            extra: {
              courierName: expeditionToUse?.name || "",
              trackingNumber: resi.trim(),
              trackingUrl: nextTrackingUrl,
            },
          }),
        }).catch(() => {})
      }

      if (shippingStatus === "completed") {
        await applyOrderCompletionEffects(updateOrder.id)
      }

      resetShippingForm()
      await loadOrders()
    } catch (err) {
      console.error("UPDATE SHIPPING ERROR:", err)
      alert("Gagal update pengiriman")
    }
  }

  const handleSyncAffiliateCommission = async (order: AdminOrder) => {
    if (!order.affiliate_profile?.trim() && !order.affiliate_referral_code?.trim()) {
      alert("Pesanan ini tidak memiliki data affiliate.")
      return
    }
    try {
      const result = await tryRecordAffiliateCommissionsForOrder(pb, order.id, "admin-manual-sync")
      if (result.created > 0) {
        alert(`Komisi affiliate berhasil dicatat (${result.created} produk).`)
      } else if (result.reason === "already_recorded") {
        alert("Komisi untuk pesanan ini sudah pernah dicatat.")
      } else if (result.reason === "no_commission_rule_for_products") {
        alert("Produk di pesanan belum punya aturan komisi aktif di Admin → Affiliate.")
      } else if (result.reason === "no_affiliate_on_order") {
        alert("Field affiliate_profile kosong di pesanan — pastikan pembeli checkout lewat link ?ref=.")
      } else if (result.reason === "payment_not_paid") {
        alert("Pembayaran belum berstatus paid.")
      } else {
        alert(`Komisi belum bisa dicatat (${result.reason || "unknown"}).`)
      }
    } catch (err) {
      console.error("SYNC AFFILIATE COMMISSION:", err)
      alert("Gagal sinkron komisi affiliate.")
    }
  }

  const handleAccPayment = async (order: AdminOrder) => {
    try {
      if (order.payment_status !== "paid") {
        alert("Belum dibayar")
        return
      }

      if (!order.payment_proof && !isGatewayOrder(order)) {
        alert("Belum ada bukti pembayaran")
        return
      }

      if (order.payment_verified) {
        alert("Sudah diverifikasi")
        return
      }

      await pb.collection("orders").update(order.id, {
        payment_verified: true,
        status: "processing",
      })
      await tryRecordAffiliateCommissionsForOrder(pb, order.id, "admin-acc")
      if (order.user_id?.trim()) {
        await createUserNotification({
          user_id: order.user_id.trim(),
          title: "Pembayaran Dikonfirmasi",
          message: `Pembayaran pesanan ${formatInvoice(order)} telah dikonfirmasi admin.`,
          type: "order",
          link: `/orders/${order.id}`,
        })
      }

      void fetch("/api/email/send-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: order.id, action: "payment-received" }),
      }).catch(() => {})

      alert("Pembayaran dikonfirmasi")
      setSelectedOrder(null)
      await loadOrders()
    } catch (err) {
      console.error("CONFIRM PAYMENT ERROR:", err)
      alert("Gagal konfirmasi")
    }
  }

  const handlePrintLabel = (order: AdminOrder) => {
    void printShippingLabelForOrder(order)
  }

  const handleDownloadPO = (order: AdminOrder) => {
    void import("@/lib/invoiceDownload").then(({ openInvoicePdf }) => openInvoicePdf(order.id))
  }

  if (loading) return <div className="p-10">Loading...</div>

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <h1 className="text-2xl font-bold">Manajemen Pesanan</h1>

        {loadError && (
          <div className="rounded-xl border border-yellow-200 bg-yellow-50 p-4 text-sm text-yellow-800">
            <div className="font-semibold">Info:</div>
            <div className="mt-1">{loadError}</div>
            <div className="mt-2 text-xs text-yellow-700">
              Debug: authValid={String(pb.authStore.isValid)} role={String(authRole)} userId={String(authUserId)}
            </div>
          </div>
        )}

        {debugInfo && (
          <div className="rounded-xl border border-gray-200 bg-gray-50 p-3 text-xs text-gray-700">
            {debugInfo}
          </div>
        )}

        <input
          placeholder="Cari nama, email, atau ID order..."
          className="w-full max-w-md rounded-lg border p-3"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label className="mb-1 block text-xs text-gray-500">Tahun</label>
            <select
              value={filterYear}
              onChange={(e) => setFilterYear(e.target.value)}
              className="rounded-lg border px-3 py-2 text-sm"
            >
              <option value="all">Semua Tahun</option>
              {availableYears.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs text-gray-500">Bulan</label>
            <select
              value={filterMonth}
              onChange={(e) => setFilterMonth(e.target.value)}
              className="rounded-lg border px-3 py-2 text-sm"
            >
              <option value="all">Semua Bulan</option>
              {Array.from({ length: 12 }).map((_, index) => {
                const month = index + 1
                return (
                  <option key={month} value={String(month)}>
                    {new Date(2026, index, 1).toLocaleString("id-ID", { month: "long" })}
                  </option>
                )
              })}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs text-gray-500">Dari tanggal</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="rounded-lg border px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-gray-500">Sampai tanggal</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="rounded-lg border px-3 py-2 text-sm"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setFilterYear("all")
              setFilterMonth("all")
              setDateFrom("")
              setDateTo("")
            }}
            className="rounded-lg border px-3 py-2 text-sm hover:bg-gray-50"
          >
            Reset tanggal
          </button>
          <button
            type="button"
            onClick={() => {
              const now = new Date()
              const firstDay = new Date(now.getFullYear(), now.getMonth(), 1)
              const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0)
              setDateFrom(formatDateInput(firstDay))
              setDateTo(formatDateInput(lastDay))
              setFilterYear(String(now.getFullYear()))
              setFilterMonth(String(now.getMonth() + 1))
            }}
            className="rounded-lg border px-3 py-2 text-sm hover:bg-gray-50"
          >
            Bulan ini
          </button>
          <button
            type="button"
            onClick={() => void handleExportExcel()}
            disabled={exporting || filtered.length === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-black px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download size={16} />
            {exporting ? "Menyiapkan Excel..." : `Export Excel (${filtered.length})`}
          </button>
        </div>

        {!loadError && orders.length === 0 && (
          <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm text-gray-700">
            <div className="font-semibold">Tidak ada data pesanan yang bisa diakses.</div>
            <div className="mt-1 text-xs text-gray-600">
              Debug: authValid={String(pb.authStore.isValid)} role={String(authRole)} userId={String(authUserId)}
            </div>
            <div className="mt-2 text-xs text-gray-600">
              Jika di PocketBase ada data orders, biasanya ini karena API Rules salah.
              Untuk cek admin, rule yang benar umumnya:
              <br />
              <code className="rounded bg-white px-1">@request.auth.role = &quot;admin&quot; || @request.auth.id = user_id</code>
              <br />
              (bukan <code className="rounded bg-white px-1">@request.auth.record.role</code>).
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTER_OPTIONS.map((filter) => (
          <button
            key={filter.value}
            onClick={() => setFilterStatus(filter.value)}
            className={`rounded-lg border px-4 py-2 text-sm ${
              filterStatus === filter.value ? "bg-black text-white" : "bg-white text-gray-600"
            }`}
          >
            {filter.label} {countStatus(filter.value)}
          </button>
        ))}
      </div>

      <div className="rounded-xl border bg-white">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-gray-500">
            <tr>
              <th className="p-4 text-left">No</th>
              <th className="p-4 text-left">Pelanggan</th>
              <th className="p-4 text-left">Item</th>
              <th className="p-4 text-left">Total</th>
              <th className="p-4 text-left">Pembayaran</th>
              <th className="p-4 text-left">Status</th>
              <th className="p-4 text-left">Resi</th>
              <th className="p-4 text-left">Tanggal</th>
              <th className="p-4 text-left">Aksi</th>
            </tr>
          </thead>

          <tbody>
            {filtered.map((order) => {
              const items = parseItems(order.items)

              return (
                <tr key={order.id} className="border-t">
                  <td className="p-4">{formatInvoice(order)}</td>
                  <td className="p-4">{order.name || "-"}</td>
                  <td className="p-4">{items.length} item</td>
                  <td className="p-4 font-semibold">Rp {(order.total || 0).toLocaleString("id-ID")}</td>

                  <td className="p-4">
                    <span className={`rounded px-2 py-1 ${getPaymentBadge(order.payment_status)}`}>
                      {order.payment_status || "-"}
                    </span>
                  </td>

                  <td className="p-4">
                    <span className={`rounded px-2 py-1 ${getStatusBadge(order.status)}`}>
                      {order.status || "-"}
                    </span>
                  </td>

                  <td className="p-4">{order.tracking_number || "-"}</td>
                  <td className="p-4">{formatDate(order.created)}</td>

                  <td className="flex gap-2 p-4">
                    <button type="button" onClick={() => setSelectedOrder(order)} aria-label={`Lihat pesanan ${formatInvoice(order)}`}>
                      <Eye size={18} />
                    </button>
                    <button
                      type="button"
                      disabled={order.payment_status !== "paid"}
                      onClick={() => openShippingModal(order)}
                      aria-label={`Update pengiriman ${formatInvoice(order)}`}
                    >
                      <Truck size={18} />
                    </button>
                    <button
                      type="button"
                      disabled={order.payment_status !== "paid"}
                      onClick={() => handlePrintLabel(order)}
                      aria-label={`Print label ${formatInvoice(order)}`}
                    >
                      <Printer size={18} />
                    </button>
                  </td>
                </tr>
              )
            })}

            {filtered.length === 0 && (
              <tr className="border-t">
                <td colSpan={9} className="p-8 text-center text-sm text-gray-500">
                  Belum ada pesanan yang cocok dengan filter ini.
                </td>
              </tr>
            )}
          </tbody>
        </table>

        {selectedOrder && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
            <div className="max-h-[90vh] w-full max-w-6xl overflow-y-auto rounded-2xl bg-white p-6">
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="mb-4 text-gray-400 hover:text-black"
              >
                x
              </button>

              <div className="mb-6 flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm uppercase tracking-[0.2em] text-gray-400">Preview Order</p>
                  <h2 className="text-2xl font-bold">Detail Pesanan</h2>
                  <p className="mt-1 text-sm text-gray-500">
                    Invoice {formatInvoice(selectedOrder)} - dibuat {formatDate(selectedOrder.created)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleDownloadPO(selectedOrder)}
                  className="rounded-lg border px-4 py-2 text-sm font-medium hover:bg-gray-50"
                >
                  Unduh Invoice
                </button>
              </div>

              <div className="grid gap-6 lg:grid-cols-[4fr_1fr]">
                <div className="space-y-6 rounded-2xl border border-gray-200 bg-gray-50 p-5">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-400">Invoice Pesanan</p>
                    <div className="mt-3 grid gap-3 rounded-2xl bg-white p-5 shadow-sm sm:grid-cols-2">
                      <div>
                        <p className="text-xs text-gray-400">Invoice</p>
                        <p className="font-semibold">{formatInvoice(selectedOrder)}</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-400">Tanggal Pesan</p>
                        <p className="font-semibold">{formatDate(selectedOrder.created)}</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-400">Nama Pelanggan</p>
                        <p className="font-semibold">{selectedOrder.name || "-"}</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-400">Email</p>
                        <p className="font-semibold">{selectedOrder.email || "-"}</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-400">Telepon</p>
                        <p className="font-semibold">{selectedOrder.phone || "-"}</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-400">Kurir / Resi</p>
                        <p className="font-semibold">{getCourierLabel(selectedOrder)} / {selectedOrder.tracking_number || "-"}</p>
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="mb-3 flex items-center justify-between">
                      <p className="text-lg font-semibold">Item Invoice</p>
                      <span className="text-sm text-gray-500">{selectedOrderItems.length} item</span>
                    </div>

                    <div className="overflow-hidden rounded-2xl border bg-white">
                      {selectedOrderDisplayItems.length > 0 ? (
                        selectedOrderDisplayItems.map((item, index) => (
                          <div
                            key={`${item.id || item.name || "item"}-${index}`}
                            className="flex items-start justify-between gap-4 border-b px-5 py-4 last:border-b-0"
                          >
                            <div>
                              <p className="font-medium">{item.name || "Produk"}</p>
                              <div className="mt-1 flex flex-wrap gap-3 text-sm text-gray-500">
                                <span>SKU: {item.sku || "-"}</span>
                                <span>Qty {item.quantity || 0}</span>
                                <span>Harga Satuan {formatCurrency(item.price)}</span>
                              </div>
                            </div>
                            <p className="font-semibold">{formatCurrency((item.price || 0) * (item.quantity || 0))}</p>
                          </div>
                        ))
                      ) : (
                        <div className="px-5 py-6 text-sm text-gray-500">Belum ada item tercatat pada pesanan ini.</div>
                      )}
                    </div>
                  </div>

                  {selectedOrderFinance?.showVoucherBlock ? (
                    <div className="rounded-2xl border border-emerald-200/70 bg-emerald-50/50 p-4">
                      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-900/75">Voucher transaksi</p>
                      <ul className="mt-3 space-y-2">
                        {selectedOrderFinance.voucherRows.map((row, idx) => (
                          <li
                            key={`${row.code}-${idx}`}
                            className="rounded-xl border border-emerald-100/80 bg-white/90 px-3 py-2 text-sm text-emerald-950"
                          >
                            <span className="font-mono font-semibold">{row.code}</span>
                            {row.title ? <span className="text-gray-600"> — {row.title}</span> : null}
                            <span className="mt-1 block text-xs text-emerald-800/85">{row.benefitLabel}</span>
                          </li>
                        ))}
                      </ul>
                      <div className="mt-3 border-t border-emerald-200/60 pt-3 text-xs text-emerald-900/80">
                        {selectedOrderFinance.discProd > 0 ? (
                          <div className="flex justify-between gap-4">
                            <span>Nilai diskon barang</span>
                            <span className="font-semibold tabular-nums">{formatCurrency(-selectedOrderFinance.discProd)}</span>
                          </div>
                        ) : null}
                        {selectedOrderFinance.discShip > 0 ? (
                          <div className={`flex justify-between gap-4 ${selectedOrderFinance.discProd > 0 ? "mt-1" : ""}`}>
                            <span>Nilai subsidi ongkir</span>
                            <span className="font-semibold tabular-nums">{formatCurrency(-selectedOrderFinance.discShip)}</span>
                          </div>
                        ) : null}
                        {selectedOrderFinance.discTotalRecorded > 0 ? (
                          <div className="mt-2 flex justify-between gap-4 border-t border-emerald-200/50 pt-2 font-medium">
                            <span>Total voucher (rekaman order)</span>
                            <span className="tabular-nums">{formatCurrency(selectedOrderFinance.discTotalRecorded)}</span>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  ) : null}

                  <div className="grid gap-4 rounded-2xl bg-white p-5 shadow-sm sm:grid-cols-2">
                    <div>
                      <p className="text-xs text-gray-400">Alamat Pengiriman</p>
                      <p className="mt-1 whitespace-pre-line text-sm font-medium leading-relaxed text-gray-800">
                        {formatAdminOrderAddressBlock(selectedOrder)}
                      </p>
                      <div className="mt-4">
                        <p className="text-xs text-gray-400">Layanan Pengiriman Dipilih</p>
                        <p className="mt-1 font-medium capitalize">
                          {getServiceLabel(selectedOrder)}
                        </p>
                        <p className="mt-3 text-xs text-gray-400">Ekspedisi</p>
                        <p className="mt-1 font-medium">
                          {getCourierLabel(selectedOrder)}
                        </p>
                      </div>
                    </div>
                    <div>
                      <p className="text-xs text-gray-400">Ringkasan Pembayaran</p>
                      <div className="mt-2 space-y-1 text-sm">
                        <div className="flex items-center justify-between">
                          <span className="text-gray-500">Subtotal barang</span>
                          <span className="font-medium">{formatCurrency(selectedOrderFinance?.subtotalBarang)}</span>
                        </div>
                        {selectedOrderFinance && selectedOrderFinance.discProd > 0 ? (
                          <div className="flex items-center justify-between text-emerald-700">
                            <span>Diskon voucher (barang)</span>
                            <span className="font-medium tabular-nums">
                              {formatCurrency(-selectedOrderFinance.discProd)}
                            </span>
                          </div>
                        ) : null}
                        {selectedOrderFinance && selectedOrderFinance.shipping.subsidy > 0 ? (
                          <>
                            <div className="flex items-center justify-between text-xs text-gray-500">
                              <span>Ongkir (tarif)</span>
                              <span className="tabular-nums">{formatCurrency(selectedOrderFinance.shipping.gross)}</span>
                            </div>
                            <div className="flex items-center justify-between text-emerald-700">
                              <span>Subsidi voucher (ongkir)</span>
                              <span className="font-medium tabular-nums">
                                {formatCurrency(-selectedOrderFinance.shipping.subsidy)}
                              </span>
                            </div>
                          </>
                        ) : (
                          <div className="flex items-center justify-between">
                            <span className="text-gray-500">Ongkir</span>
                            <span className="font-medium">{formatCurrency(selectedOrder.shipping_cost)}</span>
                          </div>
                        )}
                        {selectedOrderFinance && selectedOrderFinance.shipping.subsidy > 0 ? (
                          <div className="flex items-center justify-between border-b border-gray-100 pb-1 text-gray-700">
                            <span className="font-medium text-gray-600">Ongkir dibayar</span>
                            <span className="font-semibold tabular-nums">
                              {formatCurrency(selectedOrderFinance.shipping.net)}
                            </span>
                          </div>
                        ) : null}
                        <div className="flex items-center justify-between">
                          <span className="text-gray-500">Kode Unik</span>
                          <span className="font-medium">{selectedOrder.unique_code || 0}</span>
                        </div>
                        <div className="flex items-center justify-between border-t pt-2 text-base">
                          <span className="font-semibold">Total</span>
                          <span className="text-xl font-bold">{formatCurrency(selectedOrder.total)}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-6 rounded-2xl border border-gray-200 bg-white p-5">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-400">Informasi Pembayaran</p>
                    <div className={`mt-3 rounded-2xl border p-4 ${getPaymentInfo(selectedOrder).tone}`}>
                      <p className="font-semibold">{getPaymentInfo(selectedOrder).label}</p>
                      <p className="mt-1 text-sm">{getPaymentInfo(selectedOrder).note}</p>
                    </div>

                    <div className="mt-4 rounded-xl border border-gray-100 bg-gray-50/80 p-4 text-sm">
                      {isManualTransferOrder(selectedOrder) ? (
                        <div className="space-y-2">
                          <div className="flex justify-between gap-4">
                            <span className="text-gray-500">Metode</span>
                            <span className="font-medium text-gray-900">Transfer manual</span>
                          </div>
                          {(selectedOrder.bank_name || selectedOrder.account_number || selectedOrder.account_holder) && (
                            <div className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs">
                              {selectedOrder.bank_name ? <p>Bank: {selectedOrder.bank_name}</p> : null}
                              {selectedOrder.account_number ? (
                                <p className="font-mono">Rekening: {selectedOrder.account_number}</p>
                              ) : null}
                              {selectedOrder.account_holder ? <p>a.n. {selectedOrder.account_holder}</p> : null}
                            </div>
                          )}
                        </div>
                      ) : isGatewayOrder(selectedOrder) ? (
                        <div className="space-y-2">
                          <div className="flex justify-between gap-4">
                            <span className="text-gray-500">Gateway</span>
                            <span className="font-semibold text-gray-900">
                              {shopGatewayBrief?.name ??
                                (selectedOrder.payment_gateway
                                  ? String(selectedOrder.payment_gateway).toUpperCase()
                                  : "Memuat…")}
                            </span>
                          </div>
                          {shopGatewayBrief?.clientId ? (
                            <div className="flex justify-between gap-4 border-t border-gray-200/80 pt-2">
                              <span className="shrink-0 text-gray-500">
                                {shopGatewayBrief.clientLabel || "Client ID"}
                              </span>
                              <span className="break-all text-right font-mono text-xs font-medium text-gray-900">
                                {shopGatewayBrief.clientId}
                              </span>
                            </div>
                          ) : null}
                          {shopGatewayBrief?.fromOrderSnapshot ? (
                            <p className="text-[10px] leading-snug text-gray-500">
                              ID merchant tercatat saat checkout — tidak berubah meski admin mengganti gateway toko.
                            </p>
                          ) : shopGatewayBrief?.clientId ? (
                            <p className="text-[10px] leading-snug text-amber-800">
                              Pesanan lama: ID dari pengaturan saat ini (provider pesanan:{" "}
                              {selectedOrder.payment_gateway || "—"}).
                            </p>
                          ) : null}
                        </div>
                      ) : (
                        <div className="flex justify-between gap-4">
                          <span className="text-gray-500">Metode</span>
                          <span className="font-medium capitalize text-gray-900">
                            {selectedOrder.payment_method || "-"}
                            {selectedOrder.payment_mode ? (
                              <span className="text-gray-500"> · {selectedOrder.payment_mode}</span>
                            ) : null}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="grid gap-3 rounded-2xl bg-gray-50 p-4 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-gray-500">Status Order</span>
                      <span className={`rounded px-2 py-1 text-xs ${getStatusBadge(selectedOrder.status)}`}>
                        {selectedOrder.status || "-"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-gray-500">Status Pembayaran</span>
                      <span className={`rounded px-2 py-1 text-xs ${getPaymentBadge(selectedOrder.payment_status)}`}>
                        {selectedOrder.payment_status || "-"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-gray-500">Waktu Dibayar / Update</span>
                      <span className="font-medium">{formatDate(selectedOrder.updated || selectedOrder.created)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-gray-500">Sinkron stok/sold</span>
                      <span className={`rounded px-2 py-1 text-xs ${selectedOrder.stock_applied ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>
                        {selectedOrder.stock_applied ? "Sudah" : "Belum"}
                      </span>
                    </div>
                  </div>

                  {(selectedOrder.affiliate_profile || selectedOrder.affiliate_referral_code) && (
                    <div className="rounded-2xl border border-violet-100 bg-violet-50/80 p-4 text-sm">
                      <p className="font-semibold text-violet-900">Affiliate</p>
                      {selectedOrder.affiliate_referral_code ? (
                        <p className="mt-1 text-violet-800">
                          Kode: <span className="font-mono">{selectedOrder.affiliate_referral_code}</span>
                        </p>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => void handleSyncAffiliateCommission(selectedOrder)}
                        className="mt-3 w-full rounded-lg bg-violet-700 py-2.5 text-sm font-semibold text-white hover:bg-violet-800"
                      >
                        Catat / sinkron komisi affiliate
                      </button>
                    </div>
                  )}

                  {selectedOrder.status === "completed" && (
                    <button
                      type="button"
                      onClick={() => void handleResyncStockSold(selectedOrder)}
                      className="w-full rounded-lg border border-slate-300 bg-white py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
                    >
                      Re-sync stok/sold order ini
                    </button>
                  )}

                  <div>
                    <p className="mb-3 text-lg font-semibold">Bukti Pembayaran Lengkap</p>
                    {isGatewayOrder(selectedOrder) ? (
                      <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4 text-sm text-gray-600">
                        Bukti transfer tidak diperlukan untuk pembayaran gateway.
                        {selectedOrder.payment_proof ? (
                          <div className="mt-3 overflow-hidden rounded-lg border bg-white">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={pb.files.getURL(selectedOrder, selectedOrder.payment_proof)}
                              alt="Lampiran"
                              className="max-h-[200px] w-full object-contain"
                            />
                          </div>
                        ) : null}
                      </div>
                    ) : selectedOrder.payment_proof ? (
                      <div className="overflow-hidden rounded-2xl border bg-gray-50">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={pb.files.getURL(selectedOrder, selectedOrder.payment_proof)}
                          alt={`Bukti pembayaran ${formatInvoice(selectedOrder)}`}
                          className="max-h-[420px] w-full object-contain bg-white"
                        />
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-dashed p-6 text-sm text-gray-500">
                        Belum ada gambar bukti pembayaran yang diupload.
                      </div>
                    )}
                  </div>

                  {selectedOrder.payment_status === "paid" &&
                    !selectedOrder.payment_verified &&
                    selectedOrder.status === "pending" && (
                      <button
                        type="button"
                        onClick={() => handleAccPayment(selectedOrder)}
                        className="w-full rounded-lg bg-green-600 py-3 font-medium text-white"
                      >
                        Konfirmasi Pembayaran
                      </button>
                    )}
                </div>
              </div>
            </div>
          </div>
        )}

        {updateOrder && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <div className="w-full max-w-md rounded-xl bg-white p-6">
              <h2 className="text-lg font-bold">Update Pengiriman</h2>
              <p className="mt-1 text-sm text-gray-500">{formatInvoice(updateOrder)}</p>

              <div className="mt-4 space-y-3">
                {expeditions.length > 0 && (
                  <select
                    className="w-full rounded-lg border p-3"
                    value={selectedExpeditionId || ""}
                    onChange={(e) => setSelectedExpeditionId(e.target.value || null)}
                  >
                    <option value="">Pilih ekspedisi (opsional)</option>
                    {expeditions
                      .filter((x) => x.is_active !== false)
                      .map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.name}
                        </option>
                      ))}
                  </select>
                )}

                <input
                  className="w-full rounded-lg border p-3"
                  placeholder="Nomor resi"
                  value={resi}
                  onChange={(e) => setResi(e.target.value)}
                />

                {selectedExpeditionId && (
                  <div className="rounded-lg border bg-gray-50 p-3 text-xs text-gray-700">
                    Preview link tracking:
                    <div className="mt-1 break-all font-mono">
                      {(() => {
                        const ex = expeditions.find((x) => x.id === selectedExpeditionId)
                        const t = ex?.tracking_url_template || ""
                        if (!t) return "-"
                        return resi.trim() ? buildTrackingUrl(t, resi.trim()) : "-"
                      })()}
                    </div>
                  </div>
                )}

                {!selectedExpeditionId && resi.trim() && (
                  <div className="rounded-lg border bg-amber-50 p-3 text-xs text-amber-800">
                    Tips: Pilih ekspedisi dari dropdown supaya link tracking otomatis sesuai template.
                  </div>
                )}

                <select
                  className="w-full rounded-lg border p-3"
                  value={shippingStatus}
                  onChange={(e) => setShippingStatus(e.target.value as OrderStatus)}
                >
                  {SHIPPING_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  onClick={resetShippingForm}
                  className="w-full rounded-lg border py-2"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleUpdate}
                  className="w-full rounded-lg bg-black py-2 text-white"
                >
                  Simpan
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
