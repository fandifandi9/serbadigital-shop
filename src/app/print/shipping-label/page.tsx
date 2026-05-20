"use client"

import { Suspense, useEffect, useState } from "react"
import { useSearchParams } from "next/navigation"
import { ThermalShippingLabel, THERMAL_LABEL_WIDTH_MM } from "@/components/shipping-label/ThermalShippingLabel"
import type { ThermalLabelPrintData } from "@/lib/shippingLabel"
import { fetchThermalLabelPrintData } from "@/lib/shippingLabelOrder"

function ShippingLabelPrintInner() {
  const searchParams = useSearchParams()
  const orderId = String(searchParams.get("order") || "").trim()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [data, setData] = useState<ThermalLabelPrintData | null>(null)

  useEffect(() => {
    if (!orderId) {
      setLoading(false)
      setError("Parameter order tidak ada.")
      setData(null)
      return
    }

    let cancelled = false
    setLoading(true)
    setError(null)

    void (async () => {
      try {
        const row = await fetchThermalLabelPrintData(orderId)
        if (cancelled) return
        if (!row) {
          setError("Pesanan tidak ditemukan, tidak ada resi, atau Anda belum login.")
          setData(null)
          return
        }
        setData(row)
        setError(null)
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Gagal memuat label.")
          setData(null)
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [orderId])

  return (
    <div className="thermal-print-shell min-h-screen bg-neutral-200 p-4">
      <div className="thermal-print-chrome mb-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => window.print()}
          className="rounded-lg border border-neutral-800 bg-white px-4 py-2 text-sm font-semibold text-neutral-900 shadow-sm hover:bg-neutral-50 disabled:opacity-50"
          disabled={!data || loading}
        >
          Cetak label
        </button>
        <span className="text-xs text-neutral-600">
          {THERMAL_LABEL_WIDTH_MM}×145mm · margin @page 0 — di dialog cetak pilih <b>ukuran kertas {THERMAL_LABEL_WIDTH_MM}×145mm</b> atau &quot;Actual size&quot; / skala 100%. Jika gambar footer tidak muncul, aktifkan{" "}
          <b>Grafis latar belakang</b> (Chrome) atau setara di browser Anda.
        </span>
      </div>

      {loading ? (
        <p className="text-sm text-neutral-700">Memuat label…</p>
      ) : error ? (
        <p className="text-sm font-medium text-red-700">{error}</p>
      ) : data ? (
        <div
          className="thermal-print-wrap mx-auto shadow-md print:shadow-none"
          style={{ width: `${THERMAL_LABEL_WIDTH_MM}mm` }}
        >
          <ThermalShippingLabel {...data} />
        </div>
      ) : null}
    </div>
  )
}

export default function ShippingLabelPrintPage() {
  return (
    <Suspense fallback={<p className="p-4 text-sm text-neutral-600">Memuat…</p>}>
      <ShippingLabelPrintInner />
    </Suspense>
  )
}
