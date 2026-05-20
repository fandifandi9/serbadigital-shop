"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"

type ScrollRevealProps = {
  children: ReactNode
  className?: string
  /** Delay dasar sebelum animasi (ms) */
  delayMs?: number
  /** Tambahan delay per indeks (mis. kartu produk: index × staggerMs) */
  staggerIndex?: number
  staggerMs?: number
}

export default function ScrollReveal({
  children,
  className = "",
  delayMs = 0,
  staggerIndex = 0,
  staggerMs = 55,
}: ScrollRevealProps) {
  const totalDelay = delayMs + staggerIndex * staggerMs
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (reduced) {
      setVisible(true)
      return
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          if (totalDelay > 0) {
            window.setTimeout(() => setVisible(true), totalDelay)
          } else {
            setVisible(true)
          }
          observer.disconnect()
        }
      },
      { threshold: 0.1, rootMargin: "0px 0px -32px 0px" }
    )

    observer.observe(el)
    return () => observer.disconnect()
  }, [totalDelay])

  return (
    <div
      ref={ref}
      className={`scroll-reveal ${visible ? "scroll-reveal--visible" : ""} ${className}`.trim()}
    >
      {children}
    </div>
  )
}
