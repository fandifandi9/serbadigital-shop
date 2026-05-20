"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { pb } from "@/lib/pocketbase"

type VoucherDetail = {
  id: string
  code?: string
  title?: string
  description?: string
  is_active?: boolean
  starts_at?: string
  ends_at?: string
  min_subtotal?: number
  discount_type?: "percent" | "nominal" | string
  discount_value?: number
  target_scope?: "all" | "product" | string
  target_product_ids?: string
}

const formatCurrency = (value?: number) => `Rp ${(Number(value) || 0).toLocaleString("id-ID")}`

const toDateText = (value?: string) => {
  const raw = String(value || "").trim()
  if (!raw) return "-"
  const normalized = raw.includes("T") ? raw : raw.replace(" ", "T")
  const dt = new Date(normalized)
  if (Number.isNaN(dt.getTime())) return "-"
  return dt.toLocaleString("id-ID")
}

const parseMs = (value?: string) => {
  const raw = String(value || "").trim()
  if (!raw) return null
  const normalized = raw.includes("T") ? raw : raw.replace(" ", "T")
  const ms = new Date(normalized).getTime()
  return Number.isFinite(ms) ? ms : null
}

export default function VoucherDetailPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const [voucher, setVoucher] = useState<VoucherDetail | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const id = String(params?.id || "")
    if (!id) return
    let cancelled = false
    const load = async () => {
      setLoading(true)
      try {
        const row = await pb.collection("vouchers").getOne<VoucherDetail>(id)
        if (!cancelled) setVoucher(row)
      } catch {
        if (!cancelled) setVoucher(null)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [params?.id])

  const liveLabel = useMemo(() => {
    if (!voucher?.is_active) return "Nonaktif"
    const now = Date.now()
    const starts = parseMs(voucher.starts_at)
    const ends = parseMs(voucher.ends_at)
    if (starts && now < starts) return "Belum berlaku"
    if (ends && now > ends) return "Sudah berakhir"
    return "Aktif & berlaku"
  }, [voucher])

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-16">
        <p className="text-sm text-gray-500">Memuat detail voucher...</p>
      </div>
    )
  }

  if (!voucher) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-16">
        <p className="text-sm text-gray-500">Voucher tidak ditemukan.</p>
        <Link href="/cart" className="mt-4 inline-flex rounded-xl bg-gray-900 px-4 py-2 text-sm font-semibold text-white">
          Kembali ke Keranjang
        </Link>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <button
        type="button"
        onClick={() => router.back()}
        className="mb-6 inline-flex items-center gap-2 rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
      >
        <ArrowLeft className="h-4 w-4" />
        Kembali
      </button>

      <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-bold text-gray-900">{voucher.title || voucher.code || "Voucher"}</h1>
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">{liveLabel}</span>
        </div>
        <p className="mt-1 text-sm font-semibold text-gray-700">{String(voucher.code || "").toUpperCase() || "-"}</p>
        <p className="mt-4 text-sm text-gray-600">{voucher.description || "Tidak ada deskripsi voucher."}</p>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-gray-100 bg-gray-50 p-3">
            <div className="text-xs text-gray-500">Diskon</div>
            <div className="text-sm font-semibold text-gray-900">
              {voucher.discount_type === "percent"
                ? `${Number(voucher.discount_value) || 0}%`
                : formatCurrency(Number(voucher.discount_value) || 0)}
            </div>
          </div>
          <div className="rounded-xl border border-gray-100 bg-gray-50 p-3">
            <div className="text-xs text-gray-500">Minimal Belanja</div>
            <div className="text-sm font-semibold text-gray-900">{formatCurrency(voucher.min_subtotal)}</div>
          </div>
          <div className="rounded-xl border border-gray-100 bg-gray-50 p-3">
            <div className="text-xs text-gray-500">Mulai Berlaku</div>
            <div className="text-sm font-semibold text-gray-900">{toDateText(voucher.starts_at)}</div>
          </div>
          <div className="rounded-xl border border-gray-100 bg-gray-50 p-3">
            <div className="text-xs text-gray-500">Berakhir</div>
            <div className="text-sm font-semibold text-gray-900">{toDateText(voucher.ends_at)}</div>
          </div>
        </div>

        <div className="mt-6 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-xs text-blue-800">
          {String(voucher.target_scope || "all").toLowerCase() === "product"
            ? "Voucher ini khusus produk tertentu. Berlaku jika keranjang memuat produk target."
            : "Voucher ini berlaku untuk semua produk sesuai ketentuan minimum belanja."}
        </div>
      </div>
    </div>
  )
}
