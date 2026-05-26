"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { ChevronLeft, ChevronRight, Minus, Plus, X, RotateCcw } from "lucide-react"
import { pbFile } from "@/lib/pbImage"

type Props = {
  images: string[]
  productId: string
  activeIndex: number
  selectedVariantImageUrl?: string
  name: string
  lang: string
  onClose: () => void
  onChangeIndex: (i: number) => void
}

const MIN_SCALE = 1
const MAX_SCALE = 4
const ZOOM_STEP = 0.5

export default function ProductZoomModal({
  images,
  productId,
  activeIndex,
  selectedVariantImageUrl,
  name,
  lang,
  onClose,
  onChangeIndex,
}: Props) {
  const [scale, setScale] = useState(1)
  const [translate, setTranslate] = useState({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)
  const dragStart = useRef({ x: 0, y: 0 })
  const translateStart = useRef({ x: 0, y: 0 })
  const containerRef = useRef<HTMLDivElement>(null)
  const lastPinchDist = useRef(0)

  const currentImage =
    selectedVariantImageUrl ||
    (images[activeIndex] ? pbFile("products", productId, images[activeIndex]) : "/placeholder.png")

  const resetZoom = useCallback(() => {
    setScale(1)
    setTranslate({ x: 0, y: 0 })
  }, [])

  const handleZoomIn = () => {
    setScale((s) => Math.min(MAX_SCALE, s + ZOOM_STEP))
  }

  const handleZoomOut = () => {
    const next = Math.max(MIN_SCALE, scale - ZOOM_STEP)
    setScale(next)
    if (next <= 1) setTranslate({ x: 0, y: 0 })
  }

  const goTo = useCallback(
    (dir: -1 | 1) => {
      const n = images.length
      if (n <= 1) return
      const next = (activeIndex + dir + n) % n
      onChangeIndex(next)
      resetZoom()
    },
    [activeIndex, images.length, onChangeIndex, resetZoom],
  )

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
      if (e.key === "ArrowLeft") goTo(-1)
      if (e.key === "ArrowRight") goTo(1)
      if (e.key === "+" || e.key === "=") handleZoomIn()
      if (e.key === "-") handleZoomOut()
    }
    window.addEventListener("keydown", handleKey)
    return () => window.removeEventListener("keydown", handleKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goTo, onClose, scale])

  const handleWheel = useCallback(
    (e: React.WheelEvent) => {
      e.preventDefault()
      const delta = e.deltaY < 0 ? ZOOM_STEP * 0.5 : -ZOOM_STEP * 0.5
      const next = Math.max(MIN_SCALE, Math.min(MAX_SCALE, scale + delta))
      setScale(next)
      if (next <= 1) setTranslate({ x: 0, y: 0 })
    },
    [scale],
  )

  const handlePointerDown = (e: React.PointerEvent) => {
    if (scale <= 1) return
    e.preventDefault()
    setDragging(true)
    dragStart.current = { x: e.clientX, y: e.clientY }
    translateStart.current = { ...translate }
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
  }

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragging || scale <= 1) return
    const dx = e.clientX - dragStart.current.x
    const dy = e.clientY - dragStart.current.y
    setTranslate({
      x: translateStart.current.x + dx,
      y: translateStart.current.y + dy,
    })
  }

  const handlePointerUp = () => {
    setDragging(false)
  }

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX
      const dy = e.touches[0].clientY - e.touches[1].clientY
      lastPinchDist.current = Math.hypot(dx, dy)
    }
  }

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX
      const dy = e.touches[0].clientY - e.touches[1].clientY
      const dist = Math.hypot(dx, dy)
      if (lastPinchDist.current > 0) {
        const ratio = dist / lastPinchDist.current
        setScale((s) => Math.max(MIN_SCALE, Math.min(MAX_SCALE, s * ratio)))
      }
      lastPinchDist.current = dist
    }
  }

  const handleTouchEnd = () => {
    lastPinchDist.current = 0
    if (scale <= 1) setTranslate({ x: 0, y: 0 })
  }

  const handleDoubleClick = () => {
    if (scale > 1) {
      resetZoom()
    } else {
      setScale(2.5)
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-black/95">
      {/* Top bar */}
      <div className="flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-2">
          {images.length > 1 && (
            <span className="font-mono text-sm text-white/70">
              {activeIndex + 1} / {images.length}
            </span>
          )}
          {scale > 1 && (
            <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs text-white">
              {Math.round(scale * 100)}%
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleZoomOut}
            disabled={scale <= MIN_SCALE}
            className="rounded-full p-2 text-white/80 transition hover:bg-white/10 disabled:opacity-30"
            aria-label="Zoom out"
          >
            <Minus className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={handleZoomIn}
            disabled={scale >= MAX_SCALE}
            className="rounded-full p-2 text-white/80 transition hover:bg-white/10 disabled:opacity-30"
            aria-label="Zoom in"
          >
            <Plus className="h-5 w-5" />
          </button>
          {scale > 1 && (
            <button
              type="button"
              onClick={resetZoom}
              className="rounded-full p-2 text-white/80 transition hover:bg-white/10"
              aria-label="Reset zoom"
            >
              <RotateCcw className="h-5 w-5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="ml-2 rounded-full p-2 text-white/80 transition hover:bg-white/10"
            aria-label={lang === "EN" ? "Close" : "Tutup"}
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Main image area */}
      <div
        ref={containerRef}
        className="relative flex flex-1 items-center justify-center overflow-hidden"
        onWheel={handleWheel}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => goTo(-1)}
              className="absolute left-2 top-1/2 z-20 -translate-y-1/2 rounded-full bg-white/15 p-3 text-white backdrop-blur-sm transition hover:bg-white/25 sm:left-6"
              aria-label={lang === "EN" ? "Previous" : "Sebelumnya"}
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
            <button
              type="button"
              onClick={() => goTo(1)}
              className="absolute right-2 top-1/2 z-20 -translate-y-1/2 rounded-full bg-white/15 p-3 text-white backdrop-blur-sm transition hover:bg-white/25 sm:right-6"
              aria-label={lang === "EN" ? "Next" : "Berikutnya"}
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          </>
        )}

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={currentImage}
          alt={name}
          className="max-h-[75vh] max-w-[90vw] select-none rounded-lg object-contain"
          style={{
            transform: `scale(${scale}) translate(${translate.x / scale}px, ${translate.y / scale}px)`,
            cursor: scale > 1 ? (dragging ? "grabbing" : "grab") : "zoom-in",
            transition: dragging ? "none" : "transform 0.2s ease",
          }}
          draggable={false}
          onDoubleClick={handleDoubleClick}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
        />

        {scale <= 1 && (
          <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-4 py-2 text-xs text-white/70">
            {lang === "EN"
              ? "Double-click or scroll to zoom · Drag to pan"
              : "Klik 2x atau scroll untuk zoom · Geser untuk pindah"}
          </div>
        )}
      </div>

      {/* Bottom thumbnails */}
      {images.length > 1 && (
        <div className="flex justify-center gap-2 overflow-x-auto px-4 py-3">
          {images.map((img, idx) => {
            const url = pbFile("products", productId, img)
            return (
              <button
                key={`zoom-thumb-${idx}`}
                type="button"
                onClick={() => {
                  onChangeIndex(idx)
                  resetZoom()
                }}
                className={`h-12 w-12 shrink-0 overflow-hidden rounded-lg border-2 transition sm:h-14 sm:w-14 ${
                  idx === activeIndex
                    ? "border-white ring-1 ring-white/50"
                    : "border-transparent opacity-50 hover:opacity-80"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt="" className="h-full w-full object-cover" />
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
