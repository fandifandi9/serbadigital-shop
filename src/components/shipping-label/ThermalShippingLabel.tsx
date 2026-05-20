"use client"

import { useEffect, useLayoutEffect, useRef, useState } from "react"
import JsBarcode from "jsbarcode"
import { QRCodeSVG } from "qrcode.react"
import { normalizeTrackingForBarcode, type ThermalLabelPrintData } from "@/lib/shippingLabel"

const fontStack = '"Arial Narrow", Arial, "Helvetica Neue", Helvetica, sans-serif'

/** Ukuran kertas/stiker (aman printer — sedikit lebih kecil dari 100×150). */
export const THERMAL_LABEL_WIDTH_MM = 95
export const THERMAL_LABEL_HEIGHT_MM = 145

/** Header: kotak barcode 7×2 cm + nomor resi. */
const LABEL_HEADER_MM = 26
const LABEL_FOOTER_H_MM = 69
const LABEL_BODY_MM = THERMAL_LABEL_HEIGHT_MM - LABEL_HEADER_MM - LABEL_FOOTER_H_MM
const LABEL_FOOTER_TOP_MM = LABEL_HEADER_MM + LABEL_BODY_MM

const COL_LEFT_W_MM = 61
const COL_RIGHT_W_MM = THERMAL_LABEL_WIDTH_MM - COL_LEFT_W_MM

/** Kolom barcode 7 cm | QR */
const HEADER_BAR_W_MM = 70
const HEADER_QR_W_MM = THERMAL_LABEL_WIDTH_MM - HEADER_BAR_W_MM

const BODY_PAD_MM = 1
const BOX_GAP_MM = 1

const BARCODE_BOX_H_MM = 20
/** Lebar area gambar barcode dalam sel header (≈7 cm − padding). */
const HEADER_BAR_INNER_W_MM = HEADER_BAR_W_MM - 2 * BODY_PAD_MM
/** Target lebar gambar barcode (~98% area dalam). */
const BARCODE_TARGET_W_MM = HEADER_BAR_INNER_W_MM - 1.5
const BARCODE_TARGET_H_MM = BARCODE_BOX_H_MM - 2.5

const bodyInnerHeightMm = LABEL_BODY_MM - 2 * BODY_PAD_MM
/** Catatan: cukup 2–3 baris; sisa tinggi untuk alamat. */
const LEFT_NOTE_BOX_MM = 15
const LEFT_ADDR_BOX_MM = bodyInnerHeightMm - BOX_GAP_MM - LEFT_NOTE_BOX_MM

const RIGHT_PENJUAL_MM = 17
const RIGHT_INVOICE_MM = 13
const RIGHT_SHIP_MM =
  bodyInnerHeightMm - RIGHT_PENJUAL_MM - RIGHT_INVOICE_MM - 2 * BOX_GAP_MM

const boxStyle: React.CSSProperties = {
  boxSizing: "border-box",
  border: "1px solid #000",
  overflow: "hidden",
  lineHeight: 1.05,
}

const shipClampStyle = (fontSize: string, lines: number): React.CSSProperties => ({
  fontSize,
  fontWeight: 800,
  wordBreak: "break-word",
  overflowWrap: "anywhere" as const,
  lineHeight: 1.08,
  overflow: "hidden",
  display: "-webkit-box",
  WebkitBoxOrient: "vertical",
  WebkitLineClamp: lines,
})

/** Lebar modul CODE128 agar barcode mengisi lebar target (scanner). */
function moduleWidthForTarget(code: string, targetWidthPx: number): number {
  const len = Math.max(code.length, 8)
  const modules = 11 * len + 36
  return Math.min(3.2, Math.max(1.4, (targetWidthPx * 0.96) / modules))
}

/** Label thermal 95×145mm */
export function ThermalShippingLabel(props: ThermalLabelPrintData) {
  const svgRef = useRef<SVGSVGElement>(null)
  const footerBlobRevokeRef = useRef<string | null>(null)
  const [footerDisplaySrc, setFooterDisplaySrc] = useState(() => String(props.footerImageUrl || "").trim())

  useEffect(() => {
    let cancelled = false
    const raw = String(props.footerImageUrl || "").trim()

    if (footerBlobRevokeRef.current) {
      URL.revokeObjectURL(footerBlobRevokeRef.current)
      footerBlobRevokeRef.current = null
    }

    if (!raw) {
      setFooterDisplaySrc("")
      return
    }

    setFooterDisplaySrc(raw)

    void (async () => {
      try {
        const res = await fetch(raw, { mode: "cors", credentials: "omit", cache: "force-cache" })
        if (cancelled || !res.ok) return
        const blob = await res.blob()
        if (cancelled) return
        const obj = URL.createObjectURL(blob)
        if (cancelled) {
          URL.revokeObjectURL(obj)
          return
        }
        footerBlobRevokeRef.current = obj
        setFooterDisplaySrc(obj)
      } catch {
        /* CORS / offline */
      }
    })()

    return () => {
      cancelled = true
      if (footerBlobRevokeRef.current) {
        URL.revokeObjectURL(footerBlobRevokeRef.current)
        footerBlobRevokeRef.current = null
      }
    }
  }, [props.footerImageUrl])

  const trackingRaw = String(props.trackingNumber || "").trim()
  const trackingBarcode = normalizeTrackingForBarcode(trackingRaw) || trackingRaw
  const displayTracking = trackingBarcode || "-"
  const qrValue = trackingBarcode || trackingRaw || "-"

  const street = String(props.recipientStreet || "").trim() || "—"
  const loc = String(props.recipientLocationLine || "").trim()
  const note = String(props.recipientNote || "").trim() || "—"

  useLayoutEffect(() => {
    const svg = svgRef.current
    if (!svg || !trackingBarcode) return
    while (svg.firstChild) svg.removeChild(svg.firstChild)

    const pxPerMm = 96 / 25.4
    const targetWpx = BARCODE_TARGET_W_MM * pxPerMm
    const targetHpx = BARCODE_TARGET_H_MM * pxPerMm
    let moduleW = moduleWidthForTarget(trackingBarcode, targetWpx)

    try {
      const render = (w: number) => {
        while (svg.firstChild) svg.removeChild(svg.firstChild)
        JsBarcode(svg, trackingBarcode, {
          format: "CODE128",
          displayValue: false,
          lineColor: "#000000",
          background: "#ffffff",
          margin: 4,
          width: w,
          height: 52,
        })
      }

      render(moduleW)
      const root = svg.querySelector("g") ?? svg
      let bbox = (root as SVGGraphicsElement).getBBox()

      if (bbox.width > 0 && bbox.width < targetWpx * 0.92) {
        moduleW = Math.min(3.2, moduleW * ((targetWpx * 0.98) / bbox.width))
        render(moduleW)
        bbox = (root as SVGGraphicsElement).getBBox()
      }

      if (bbox.width > 0 && bbox.height > 0) {
        const pad = 4
        svg.setAttribute(
          "viewBox",
          `${bbox.x - pad} ${bbox.y - pad} ${bbox.width + pad * 2} ${bbox.height + pad * 2}`,
        )
        svg.setAttribute("preserveAspectRatio", "xMidYMid meet")
        svg.removeAttribute("width")
        svg.removeAttribute("height")

        const aspect = bbox.width / bbox.height
        let drawW = targetWpx
        let drawH = drawW / aspect
        if (drawH > targetHpx) {
          drawH = targetHpx
          drawW = drawH * aspect
        }
        svg.style.width = `${drawW / pxPerMm}mm`
        svg.style.height = `${drawH / pxPerMm}mm`
        svg.style.display = "block"
        svg.style.margin = "auto"
      }
    } catch {
      /* ignore */
    }
  }, [trackingBarcode])

  const qrPx = 50

  const shipLine =
    (props.courierName || "—") + (props.courierService ? ` · ${props.courierService}` : "")
  const shipLen = shipLine.length
  const shipFont =
    shipLen > 48 ? "3.35mm" : shipLen > 34 ? "3.6mm" : shipLen > 22 ? "3.9mm" : "4.25mm"
  const shipLines = shipLen > 48 ? 4 : shipLen > 30 ? 5 : 6

  return (
    <div
      className="relative box-border overflow-hidden bg-white text-black"
      style={{
        width: `${THERMAL_LABEL_WIDTH_MM}mm`,
        height: `${THERMAL_LABEL_HEIGHT_MM}mm`,
        fontFamily: fontStack,
        border: "1px solid #000",
      }}
    >
      <div
        className="absolute box-border overflow-hidden"
        style={{
          left: 0,
          top: 0,
          width: `${HEADER_BAR_W_MM}mm`,
          height: `${LABEL_HEADER_MM}mm`,
          borderRight: "1px solid #000",
          borderBottom: "1px solid #000",
          padding: `${BODY_PAD_MM}mm`,
        }}
      >
        <div
          className="mx-auto box-border"
          style={{
            width: `${HEADER_BAR_INNER_W_MM}mm`,
            height: `${BARCODE_BOX_H_MM}mm`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxSizing: "border-box",
          }}
        >
          <svg ref={svgRef} className="block" />
        </div>
        <div
          className="mx-auto box-border text-center font-bold"
          style={{
            marginTop: "0.35mm",
            fontSize: "3.35mm",
            lineHeight: 1.05,
            maxWidth: `${HEADER_BAR_INNER_W_MM}mm`,
            wordBreak: "break-all",
          }}
        >
          {displayTracking}
        </div>
      </div>

      <div
        className="absolute box-border overflow-hidden"
        style={{
          left: `${HEADER_BAR_W_MM}mm`,
          top: 0,
          width: `${HEADER_QR_W_MM}mm`,
          height: `${LABEL_HEADER_MM}mm`,
          borderBottom: "1px solid #000",
          padding: `${BODY_PAD_MM}mm`,
        }}
      >
        <div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 overflow-hidden"
          style={{ width: `${qrPx}px`, height: `${qrPx}px` }}
        >
          <QRCodeSVG value={qrValue} size={qrPx} level="M" marginSize={0} />
        </div>
      </div>

      <div
        className="absolute box-border overflow-hidden"
        style={{
          left: 0,
          top: `${LABEL_HEADER_MM}mm`,
          width: `${COL_LEFT_W_MM}mm`,
          height: `${LABEL_BODY_MM}mm`,
          borderRight: "1px solid #000",
          borderBottom: "1px solid #000",
          padding: `${BODY_PAD_MM}mm`,
          lineHeight: 1.05,
        }}
      >
        <div
          style={{
            ...boxStyle,
            height: `${LEFT_ADDR_BOX_MM}mm`,
            marginBottom: `${BOX_GAP_MM}mm`,
            padding: "1mm",
          }}
        >
          <div style={{ fontSize: "2.7mm", marginBottom: "0.3mm" }}>Alamat tujuan:</div>
          <div className="overflow-hidden" style={{ fontSize: "3.5mm", wordBreak: "break-word" }}>
            {street}
            {loc ? (
              <>
                <br />
                {loc}
              </>
            ) : null}
          </div>
          <div className="font-bold" style={{ fontSize: "4.4mm", marginTop: "0.45mm", wordBreak: "break-word" }}>
            {props.recipientName || "—"}
          </div>
          <div style={{ fontSize: "3.65mm", marginTop: "0.2mm", wordBreak: "break-all" }}>
            {props.recipientPhone || "—"}
          </div>
        </div>
        <div
          style={{
            ...boxStyle,
            height: `${LEFT_NOTE_BOX_MM}mm`,
            padding: "1mm",
          }}
        >
          <div style={{ fontSize: "2.7mm", marginBottom: "0.2mm" }}>Catatan pembeli:</div>
          <div
            className="overflow-hidden"
            style={{
              fontSize: "3.25mm",
              wordBreak: "break-word",
              lineHeight: 1.1,
              display: "-webkit-box",
              WebkitBoxOrient: "vertical",
              WebkitLineClamp: 3,
            }}
          >
            {note}
          </div>
        </div>
      </div>

      <div
        className="absolute box-border overflow-hidden"
        style={{
          left: `${COL_LEFT_W_MM}mm`,
          top: `${LABEL_HEADER_MM}mm`,
          width: `${COL_RIGHT_W_MM}mm`,
          height: `${LABEL_BODY_MM}mm`,
          borderBottom: "1px solid #000",
          padding: `${BODY_PAD_MM}mm`,
          lineHeight: 1.05,
        }}
      >
        <div
          style={{
            ...boxStyle,
            height: `${RIGHT_PENJUAL_MM}mm`,
            marginBottom: `${BOX_GAP_MM}mm`,
            padding: "1mm",
          }}
        >
          <div style={{ fontSize: "2.7mm", marginBottom: "0.2mm" }}>Penjual:</div>
          <div className="overflow-hidden" style={{ fontSize: "3.8mm", fontWeight: 700, wordBreak: "break-word" }}>
            {props.sellerName || "—"}
          </div>
          <div style={{ fontSize: "3.45mm", marginTop: "0.2mm", wordBreak: "break-all" }}>
            {props.sellerPhone || "—"}
          </div>
        </div>

        <div
          style={{
            ...boxStyle,
            height: `${RIGHT_INVOICE_MM}mm`,
            marginBottom: `${BOX_GAP_MM}mm`,
            padding: "1mm",
          }}
        >
          <div style={{ fontSize: "2.7mm", marginBottom: "0.2mm" }}>Invoice:</div>
          <div className="font-bold" style={{ fontSize: "4.2mm", wordBreak: "break-all" }}>
            {props.invoiceNumber || "—"}
          </div>
        </div>

        <div
          style={{
            ...boxStyle,
            height: `${RIGHT_SHIP_MM}mm`,
            padding: "1mm",
          }}
        >
          <div style={{ fontSize: "2.7mm", marginBottom: "0.2mm" }}>Pengiriman:</div>
          <div className="font-bold" style={{ ...shipClampStyle(shipFont, shipLines) }}>
            {shipLine}
          </div>
        </div>
      </div>

      <div
        className="absolute box-border overflow-hidden bg-white"
        style={{
          left: 0,
          top: `${LABEL_FOOTER_TOP_MM}mm`,
          width: `${THERMAL_LABEL_WIDTH_MM}mm`,
          height: `${LABEL_FOOTER_H_MM}mm`,
          borderTop: "1px solid #000",
        }}
      >
        {footerDisplaySrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={footerDisplaySrc}
            alt=""
            className="thermal-label-footer-img block"
            loading="eager"
            decoding="sync"
            style={{
              width: `${THERMAL_LABEL_WIDTH_MM}mm`,
              height: `${LABEL_FOOTER_H_MM}mm`,
              objectFit: "contain",
              objectPosition: "center",
              WebkitPrintColorAdjust: "exact",
              printColorAdjust: "exact",
            }}
          />
        ) : (
          <div
            className="flex h-full w-full items-center justify-center text-center"
            style={{ fontSize: "2.85mm", lineHeight: 1.05, padding: "1mm" }}
          >
            Unggah footer label
            <br />
            Admin → Pengaturan toko · shipping_label_footer
          </div>
        )}
      </div>
    </div>
  )
}
