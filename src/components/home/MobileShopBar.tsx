"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { ShoppingBag, ShoppingCart } from "lucide-react"
import { useCart } from "@/context/CartContext"
import { useApp } from "@/context/AppContext"

export default function MobileShopBar() {
  const { lang } = useApp()
  const { items } = useCart()
  const [show, setShow] = useState(false)

  const cartCount = items.reduce((acc, i) => acc + i.quantity, 0)

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY
      const docH = document.documentElement.scrollHeight
      const viewH = window.innerHeight
      const nearFooter = y + viewH > docH - 120
      setShow(y > 420 && !nearFooter)
    }

    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  const en = lang === "EN"

  return (
    <div
      className={`fixed bottom-0 left-0 right-0 z-40 border-t border-zinc-200/90 bg-white/95 px-4 py-3 shadow-[0_-8px_30px_rgba(0,0,0,0.08)] backdrop-blur-md transition-all duration-300 lg:hidden ${
        show ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-full opacity-0"
      }`}
      role="region"
      aria-label={en ? "Quick shop" : "Belanja cepat"}
      aria-hidden={!show}
    >
      <div className="mx-auto flex max-w-lg items-center gap-3">
        <Link
          href="/products"
          className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-zinc-900 py-3 text-sm font-bold text-white shadow-lg shadow-zinc-900/20 transition active:scale-[0.98]"
        >
          <ShoppingBag className="h-4 w-4" aria-hidden />
          {en ? "Shop now" : "Belanja"}
        </Link>
        <Link
          href="/cart"
          className="relative inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-800 transition active:scale-[0.98]"
          aria-label={en ? "Cart" : "Keranjang"}
        >
          <ShoppingCart className="h-5 w-5" />
          {cartCount > 0 ? (
            <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
              {cartCount > 99 ? "99+" : cartCount}
            </span>
          ) : null}
        </Link>
      </div>
      <div className="h-[env(safe-area-inset-bottom)]" />
    </div>
  )
}
