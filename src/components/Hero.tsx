"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { useApp } from "@/context/AppContext"
import { useNavChromeOptional } from "@/context/NavChromeContext"
import { FALLBACK_HERO_SLIDES, fetchActiveHeroSlides, type HeroDisplaySlide } from "@/lib/heroSlides"

const SLIDE_MS = 6000
/** Teks/CTA muncul di ~2 detik terakhir tiap slide agar gambar tampil bersih dulu. */
const OVERLAY_REVEAL_MS = 2000

export default function Hero() {
  const { lang } = useApp()
  const navChrome = useNavChromeOptional()
  const navVisible = navChrome?.navVisible ?? true
  const [atPageTop, setAtPageTop] = useState(true)
  const [slides, setSlides] = useState<HeroDisplaySlide[]>(FALLBACK_HERO_SLIDES)
  const [active, setActive] = useState(0)
  const [paused, setPaused] = useState(false)
  const [showOverlay, setShowOverlay] = useState(false)
  const slideStartedAt = useRef(0)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const fromPb = await fetchActiveHeroSlides()
      if (cancelled) return
      if (fromPb.length > 0) setSlides(fromPb)
    })()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const syncTop = () => setAtPageTop(window.scrollY <= 10)
    syncTop()
    window.addEventListener("scroll", syncTop, { passive: true })
    return () => window.removeEventListener("scroll", syncTop)
  }, [])

  /** Hero membesar mengisi ruang navbar hanya di atas halaman & saat navbar idle-hide */
  const immersiveHero = atPageTop && !navVisible

  const nSlides = Math.max(1, slides.length)
  const safeActive = nSlides > 0 ? active % nSlides : 0
  const current = slides[safeActive] ?? slides[0]

  const go = useCallback(
    (dir: -1 | 1) => {
      setActive((i) => {
        const n = slides.length
        if (n <= 0) return 0
        return (i + dir + n) % n
      })
    },
    [slides.length],
  )

  useEffect(() => {
    if (paused || slides.length <= 1) return
    const t = window.setInterval(() => setActive((i) => (i + 1) % slides.length), SLIDE_MS)
    return () => window.clearInterval(t)
  }, [paused, slides.length])

  useEffect(() => {
    if (active >= slides.length) setActive(0)
  }, [active, slides.length])

  useEffect(() => {
    slideStartedAt.current = Date.now()
    setShowOverlay(false)
  }, [safeActive])

  useEffect(() => {
    const revealAt = SLIDE_MS - OVERLAY_REVEAL_MS

    const tick = () => {
      const elapsed = Date.now() - slideStartedAt.current
      if (elapsed >= revealAt) setShowOverlay(true)
    }

    tick()
    if (paused) return

    const interval = window.setInterval(tick, 80)
    return () => window.clearInterval(interval)
  }, [safeActive, paused])

  // Jika tidak ada slide (PB unreachable), tidak render hero sama sekali
  if (slides.length === 0) return null

  const overlayTitle =
    lang === "EN"
      ? current?.titleEn || current?.titleId
      : current?.titleId || current?.titleEn

  const defaultHeadline =
    lang === "EN" ? (
      <>
        Discover Your Dream Products{" "}
        <span className="bg-gradient-to-r from-amber-300 via-orange-300 to-rose-300 bg-clip-text text-transparent">
          Right Here
        </span>
      </>
    ) : (
      <>
        Temukan Produk Impian Anda{" "}
        <span className="bg-gradient-to-r from-amber-300 via-orange-300 to-rose-300 bg-clip-text text-transparent">
          Di Sini
        </span>
      </>
    )

  const slideLink = current?.linkUrl?.trim()

  return (
    <section
      className="relative w-full overflow-hidden bg-zinc-950"
      aria-label={lang === "EN" ? "Featured products" : "Produk unggulan"}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div
        className={`relative w-full transition-[height] duration-300 ease-out ${
          immersiveHero
            ? "h-[min(100svh,860px)] min-h-[360px] sm:min-h-[420px]"
            : "h-[min(72svh,700px)] min-h-[320px] sm:h-[min(78svh,760px)] sm:min-h-[360px]"
        }`}
      >
        {slides.map((slide, i) => {
          const on = i === safeActive
          const alt = lang === "EN" ? slide.altEn : slide.altId
          const inner = (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={slide.src}
              alt={alt}
              className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-[1000ms] ease-out ${
                on ? "z-10 scale-100 opacity-100" : "pointer-events-none z-0 scale-[1.03] opacity-0"
              }`}
              style={{ objectPosition: slide.objectPosition }}
              fetchPriority={i === 0 ? "high" : "low"}
              loading={i === 0 ? "eager" : "lazy"}
              decoding="async"
            />
          )
          return slideLink && on ? (
            <Link key={slide.id} href={slideLink} className="absolute inset-0 z-10 block">
              {inner}
            </Link>
          ) : (
            <div key={slide.id} className="absolute inset-0">
              {inner}
            </div>
          )
        })}

        {/* Gradasi atas — hanya saat navbar terlihat (menyatu dengan navbar transparan) */}
        <div
          className={`pointer-events-none absolute inset-x-0 top-0 z-20 h-16 bg-gradient-to-b from-zinc-950/50 to-transparent transition-opacity duration-300 sm:h-[4.25rem] ${
            navVisible ? "opacity-100" : "opacity-0"
          }`}
          aria-hidden
        />
        <div
          className={`hero-overlay-gradient pointer-events-none absolute inset-0 z-20 bg-gradient-to-b from-zinc-950/10 via-zinc-950/25 to-zinc-950/80 ${
            showOverlay ? "hero-overlay-gradient--visible" : ""
          }`}
          aria-hidden
        />

        {/* Konten overlay — muncul di akhir slide */}
        <div
          className={`hero-overlay-panel relative z-30 flex h-full flex-col justify-end px-4 pb-16 pt-8 sm:px-8 sm:pb-20 lg:px-12 ${
            showOverlay ? "hero-overlay-panel--visible" : ""
          }`}
          aria-hidden={!showOverlay}
        >
          <div className="mx-auto w-full max-w-7xl">
            <p className="hero-overlay-item mb-3 inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-white/95 backdrop-blur-md">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.8)]" aria-hidden />
              {lang === "EN" ? "Cameras · Drones · Gadgets" : "Kamera · Drone · Gadget"}
            </p>

            <h1 className="hero-overlay-item max-w-3xl text-3xl font-extrabold leading-[1.08] tracking-tight text-white drop-shadow-lg sm:text-4xl md:text-5xl lg:text-[3.25rem]">
              {overlayTitle ? (
                <span className="bg-gradient-to-r from-white via-white to-white/90 bg-clip-text text-transparent">
                  {overlayTitle}
                </span>
              ) : (
                defaultHeadline
              )}
            </h1>

            <p className="hero-overlay-item mt-3 max-w-xl text-sm leading-relaxed text-white/90 sm:text-base">
              {lang === "EN"
                ? "Cameras, tripods, studio lights, mics, drones, gimbals & smartwatches—DJI, Ulanzi, Huawei, Costa, Aochuan."
                : "Kamera, tripod, lampu studio, mikrofon, drone, gimbal & smartwatch—DJI, Ulanzi, Huawei, Costa, Aochuan."}
            </p>

            <div className="hero-overlay-item mt-6 flex flex-wrap gap-3">
              <Link
                href="/products"
                className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-white px-7 py-3 text-sm font-semibold text-zinc-900 shadow-lg shadow-black/20 transition hover:scale-[1.03] hover:bg-amber-50"
              >
                {lang === "EN" ? "Shop now" : "Belanja"}
              </Link>
              <Link
                href="/#katalog"
                className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-white/35 bg-white/10 px-7 py-3 text-sm font-semibold text-white backdrop-blur-sm transition hover:scale-[1.03] hover:bg-white/20"
              >
                {lang === "EN" ? "View catalog" : "Lihat katalog"}
              </Link>
            </div>
          </div>
        </div>

        {slides.length > 1 ? (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              className="absolute left-3 top-1/2 z-40 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/30 text-white backdrop-blur-md transition hover:bg-black/45 sm:left-5"
              aria-label={lang === "EN" ? "Previous slide" : "Slide sebelumnya"}
            >
              <ChevronLeft className="h-5 w-5" strokeWidth={2} aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              className="absolute right-3 top-1/2 z-40 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/30 text-white backdrop-blur-md transition hover:bg-black/45 sm:right-5"
              aria-label={lang === "EN" ? "Next slide" : "Slide berikutnya"}
            >
              <ChevronRight className="h-5 w-5" strokeWidth={2} aria-hidden />
            </button>

            <div className="absolute inset-x-0 bottom-4 z-40 flex justify-center px-4 sm:bottom-6">
              <div className="flex max-w-md flex-1 items-center gap-2 rounded-2xl border border-white/15 bg-black/35 px-3 py-2.5 backdrop-blur-xl">
                <span className="hidden min-w-[2.25rem] font-mono text-[10px] tabular-nums text-white/70 sm:block">
                  {String(safeActive + 1).padStart(2, "0")}/{String(slides.length).padStart(2, "0")}
                </span>
                <div className="flex min-w-0 flex-1 items-center gap-1.5">
                  {slides.map((slide, i) => (
                    <button
                      key={slide.id}
                      type="button"
                      onClick={() => setActive(i)}
                      className={`relative h-1 flex-1 overflow-hidden rounded-full bg-white/25 transition ${
                        i === safeActive ? "h-[5px] bg-white/40" : "hover:bg-white/35"
                      }`}
                      aria-label={lang === "EN" ? `Slide ${i + 1}` : `Slide ${i + 1}`}
                      aria-current={i === safeActive}
                    >
                      {i === safeActive ? (
                        <span
                          key={safeActive}
                          className="hero-dot-fill absolute inset-0 rounded-full bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400"
                          style={{
                            animationDuration: `${SLIDE_MS}ms`,
                            animationPlayState: paused ? "paused" : "running",
                          }}
                        />
                      ) : null}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </>
        ) : null}
      </div>
    </section>
  )
}
