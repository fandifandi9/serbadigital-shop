"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { useApp } from "@/context/AppContext"
import { pocketBaseAuthorizationHeader } from "@/lib/pocketbase"
import { pbFile } from "@/lib/pbImage"
import { openWhatsAppChat } from "@/lib/whatsappStorefront"
import { productUrl } from "@/lib/productSlug"

type CatalogItem = {
  id: string
  name_id?: string
  name_en?: string
  image?: string[]
  sku?: string
  b2b_price: number
  stock_status: string
  stock_label_id: string
  stock_label_en: string
}

type CatalogResponse = {
  tier?: { name: string; slug: string }
  company_name?: string
  items: CatalogItem[]
}

function formatRp(n: number) {
  return `Rp ${n.toLocaleString("id-ID")}`
}

function canProcessOrder(item: CatalogItem) {
  return item.stock_status !== "empty"
}

export default function B2bCatalogPage() {
  const { lang } = useApp()
  const en = lang === "EN"
  const [data, setData] = useState<CatalogResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [copied, setCopied] = useState(false)
  const [qtyByProduct, setQtyByProduct] = useState<Record<string, number>>({})
  const [orderName, setOrderName] = useState("")
  const [orderNote, setOrderNote] = useState("")

  const load = useCallback(async () => {
    const auth = pocketBaseAuthorizationHeader()
    if (!auth) return
    setLoading(true)
    try {
      const res = await fetch("/api/b2b/catalog", { headers: { Authorization: auth } })
      if (res.ok) {
        setData(await res.json())
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const filtered = useMemo(() => {
    const items = data?.items ?? []
    const q = search.trim().toLowerCase()
    if (!q) return items
    return items.filter((p) => {
      const name = `${p.name_id || ""} ${p.name_en || ""} ${p.sku || ""}`.toLowerCase()
      return name.includes(q)
    })
  }, [data, search])

  const copyPriceList = () => {
    const lines = filtered.map((p) => {
      const name = en ? p.name_en || p.name_id : p.name_id || p.name_en
      const st = en ? p.stock_label_en : p.stock_label_id
      return `${name} | ${formatRp(p.b2b_price)} | ${st}${p.sku ? ` | SKU: ${p.sku}` : ""}`
    })
    const header = `Katalog Mitra B2B — Tier: ${data?.tier?.name || ""}\n`
    void navigator.clipboard.writeText(header + lines.join("\n"))
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const selectedOrderItems = useMemo(() => {
    return filtered
      .filter((item) => canProcessOrder(item))
      .map((item) => ({ item, qty: Math.max(0, Number(qtyByProduct[item.id]) || 0) }))
      .filter((row) => row.qty > 0)
  }, [filtered, qtyByProduct])

  const orderTotal = useMemo(
    () =>
      selectedOrderItems.reduce(
        (acc, row) => acc + row.qty * (Number(row.item.b2b_price) || 0),
        0,
      ),
    [selectedOrderItems],
  )

  const updateQty = (item: CatalogItem, value: string) => {
    if (!canProcessOrder(item)) return
    const parsed = Math.max(0, Number(String(value || "").replace(/[^\d]/g, "")) || 0)
    setQtyByProduct((prev) => ({ ...prev, [item.id]: parsed }))
  }

  const submitProcessOrderToAdmin = () => {
    if (selectedOrderItems.length === 0) {
      window.alert(
        en
          ? "Please set quantity for at least one available product."
          : "Isi jumlah minimal satu produk yang tersedia (bukan stok kosong).",
      )
      return
    }
    const origin = typeof window !== "undefined" ? window.location.origin : ""
    const lines = selectedOrderItems.map(({ item, qty }, idx) => {
      const name = en ? item.name_en || item.name_id : item.name_id || item.name_en
      const subtotal = qty * (Number(item.b2b_price) || 0)
      const link = `${origin}${productUrl({ id: item.id, name_id: item.name_id, name_en: item.name_en })}`
      const sku = String(item.sku || "").trim() || "-"
      return [
        `${idx + 1}. ${name}`,
        `SKU: ${sku}`,
        `Qty: ${qty}`,
        `${en ? "Price" : "Harga"}: ${formatRp(item.b2b_price)}`,
        `Subtotal: ${formatRp(subtotal)}`,
        `${en ? "Product URL" : "Link produk"}: ${link}`,
      ].join("\n")
    })
    const header = en
      ? `B2B PROCESS ORDER\nCustomer: ${orderName.trim() || data?.company_name || "-"}\nTier: ${data?.tier?.name || "-"}`
      : `PROSES ORDER B2B\nNama: ${orderName.trim() || data?.company_name || "-"}\nTier: ${data?.tier?.name || "-"}`
    const note = orderNote.trim()
    const body = [
      header,
      "",
      "------------------------------",
      ...(en ? ["Order items:"] : ["Daftar pesanan:"]),
      lines.join("\n\n------------------------------\n"),
      "",
      `${en ? "Total" : "Total"}: ${formatRp(orderTotal)}`,
      note ? `${en ? "Note" : "Catatan"}: ${note}` : "",
    ]
      .filter(Boolean)
      .join("\n")
    void openWhatsAppChat({ lang, extraText: body })
  }

  if (loading) {
    return <div className="py-16 text-center text-sm text-gray-500">Memuat katalog…</div>
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 pb-28">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            {en ? "B2B price catalog" : "Katalog harga mitra"}
          </h1>
          <p className="mt-1 text-sm text-gray-600">
            {data?.company_name ? `${data.company_name} · ` : ""}
            Tier: <strong>{data?.tier?.name || "—"}</strong>
            {" · "}
            {en
              ? "Process order via form below — sent to admin on WhatsApp"
              : "Proses order lewat form di bawah — dikirim ke admin via WhatsApp"}
          </p>
        </div>
        <button
          type="button"
          onClick={copyPriceList}
          className="inline-flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-900 hover:bg-gray-50"
        >
          {copied ? (en ? "Copied" : "Tersalin") : en ? "Copy price list" : "Salin daftar harga"}
        </button>
      </div>

      <div className="relative mb-6 max-w-md">
        <input
          type="search"
          placeholder={en ? "Search product…" : "Cari produk…"}
          className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-sm"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="mb-6 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
        <h2 className="text-sm font-semibold text-gray-900">
          {en ? "Process order to admin" : "Proses order ke admin"}
        </h2>
        <p className="mt-1 text-xs text-gray-500">
          {en
            ? "Set quantities on product cards (not available when stock is empty), then submit."
            : "Isi jumlah di kartu produk (tidak bisa jika stok kosong), lalu kirim proses order."}
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <input
            type="text"
            value={orderName}
            onChange={(e) => setOrderName(e.target.value)}
            placeholder={en ? "Name / store (optional)" : "Nama / toko (opsional)"}
            className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={orderNote}
            onChange={(e) => setOrderNote(e.target.value)}
            placeholder={en ? "Order note (optional)" : "Catatan pesanan (opsional)"}
            className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-gray-700">
            {en ? "Selected items" : "Item dipilih"}:{" "}
            <strong>{selectedOrderItems.length}</strong> · {en ? "Total" : "Total"}:{" "}
            <strong>{formatRp(orderTotal)}</strong>
          </p>
          <button
            type="button"
            onClick={submitProcessOrderToAdmin}
            disabled={selectedOrderItems.length === 0}
            className="rounded-xl bg-[#25D366] px-4 py-2 text-sm font-semibold text-white hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {en ? "Send process order" : "Kirim proses order"}
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="text-center text-sm text-gray-500">
          {en ? "No products with B2B price for your tier yet." : "Belum ada produk dengan harga B2B untuk tier Anda."}
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((item) => {
            const name = en ? item.name_en || item.name_id : item.name_id || item.name_en
            const img = item.image?.[0] ? pbFile("products", item.id, item.image[0]) : "/placeholder.png"
            const ready = item.stock_status === "ready"
            const empty = item.stock_status === "empty"
            const orderable = canProcessOrder(item)
            const qty = qtyByProduct[item.id] ?? 0

            return (
              <div
                key={item.id}
                className={`flex flex-col overflow-hidden rounded-2xl border bg-white shadow-sm ${
                  empty ? "border-rose-100 opacity-95" : "border-gray-100"
                }`}
              >
                <div className="aspect-square bg-gray-50 p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img} alt="" className="h-full w-full object-contain" />
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <p className="line-clamp-2 text-sm font-semibold text-gray-900">{name}</p>
                  {item.sku ? <p className="mt-1 text-xs text-gray-400">SKU: {item.sku}</p> : null}
                  <p className="mt-2 text-lg font-bold text-gray-900">{formatRp(item.b2b_price)}</p>
                  <span
                    className={`mt-2 inline-flex w-fit rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      ready
                        ? "bg-emerald-100 text-emerald-800"
                        : empty
                          ? "bg-rose-100 text-rose-700"
                          : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {en ? item.stock_label_en : item.stock_label_id}
                  </span>

                  {orderable ? (
                    <div className="mt-3">
                      <label className="mb-1 block text-xs font-medium text-gray-500">
                        {en ? "Qty for process order" : "Jumlah untuk proses order"}
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={qty}
                        onChange={(e) => updateQty(item, e.target.value)}
                        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"
                      />
                    </div>
                  ) : (
                    <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                      {en
                        ? "Out of stock — cannot add to process order."
                        : "Stok kosong — tidak bisa proses order."}
                    </p>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
