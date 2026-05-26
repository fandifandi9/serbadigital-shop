"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useApp } from "@/context/AppContext"
import { useCart } from "@/context/CartContext"
import { Bell, Globe, Menu, MessageCircle, ShoppingCart, X } from "lucide-react"
import { pb, pbFile } from "@/lib/pocketbase"
import type { AccountNotification } from "@/lib/notifications"
import { ACCOUNT_NOTIFICATIONS_CHANGED_EVENT, countUnreadNotificationsForDisplay } from "@/lib/notifications"
import { openWhatsAppChat } from "@/lib/whatsappStorefront"
import { usePathname, useRouter } from "next/navigation"
import Link from "next/link"
import BrandMark from "@/components/brand/BrandMark"
import { AUTH_LOGOUT_EVENT, signOutToHome } from "@/lib/authNavigation"
import { useNavChrome } from "@/context/NavChromeContext"

const IDLE_HIDE_MS = 3000
const TOP_REVEAL_PX = 72

export default function Navbar() {
  const router = useRouter()
  const { lang, setLang, setShowLogin, storefrontUser, setUser } = useApp()
  const user = storefrontUser
  const { items } = useCart()

  const [scrolled, setScrolled] = useState(false)
  const { navVisible, setNavVisible } = useNavChrome()
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [openUser, setOpenUser] = useState(false)
  const [unreadNotifCount, setUnreadNotifCount] = useState(0)
  const lastScrolledRef = useRef(false)
  const idleHideTimerRef = useRef<number | null>(null)
  const [reduceMotion, setReduceMotion] = useState(false)

  const pathname = usePathname()

  const mainNavLinks = [
    { href: "/", label: lang === "EN" ? "Home" : "Beranda" },
    { href: "/products", label: lang === "EN" ? "Products" : "Produk" },
    { href: "/about", label: lang === "EN" ? "About" : "Tentang" },
    { href: "/contact", label: lang === "EN" ? "Contact" : "Kontak" },
  ]

  const isActive = (path: string) => {
    if (path === "/") return pathname === "/"
    return pathname.startsWith(path)
  }

  const cartCount = items.reduce((acc, i) => acc + i.quantity, 0)

  useEffect(() => {
    setMobileNavOpen(false)
    setNavVisible(true)
  }, [pathname])

  const clearIdleHideTimer = () => {
    if (idleHideTimerRef.current != null) {
      window.clearTimeout(idleHideTimerRef.current)
      idleHideTimerRef.current = null
    }
  }

  const scheduleNavHide = useCallback(() => {
    if (idleHideTimerRef.current != null) {
      window.clearTimeout(idleHideTimerRef.current)
      idleHideTimerRef.current = null
    }
    if (reduceMotion || mobileNavOpen || openUser) return
    idleHideTimerRef.current = window.setTimeout(() => {
      setNavVisible(false)
    }, IDLE_HIDE_MS)
  }, [reduceMotion, mobileNavOpen, openUser])

  const revealNav = useCallback(() => {
    setNavVisible(true)
    scheduleNavHide()
  }, [scheduleNavHide])

  useEffect(() => {
    setReduceMotion(window.matchMedia("(prefers-reduced-motion: reduce)").matches)
  }, [])

  useEffect(() => {
    if (mobileNavOpen || openUser) {
      clearIdleHideTimer()
      setNavVisible(true)
      return
    }

    const onActivity = () => revealNav()
    const onMouseMove = (e: MouseEvent) => {
      if (e.clientY <= TOP_REVEAL_PX) setNavVisible(true)
      scheduleNavHide()
    }

    revealNav()
    window.addEventListener("touchstart", onActivity, { passive: true })
    window.addEventListener("keydown", onActivity)
    window.addEventListener("mousemove", onMouseMove, { passive: true })

    return () => {
      clearIdleHideTimer()
      window.removeEventListener("touchstart", onActivity)
      window.removeEventListener("keydown", onActivity)
      window.removeEventListener("mousemove", onMouseMove)
    }
  }, [mobileNavOpen, openUser, pathname, revealNav, scheduleNavHide])

  useEffect(() => {
    let rafId = 0
    const updateScrolled = () => {
      const next = window.scrollY > 10
      if (next !== lastScrolledRef.current) {
        lastScrolledRef.current = next
        setScrolled(next)
      }
      rafId = 0
    }
    const handleScroll = () => {
      revealNav()
      if (rafId) return
      rafId = window.requestAnimationFrame(updateScrolled)
    }
    updateScrolled()
    window.addEventListener("scroll", handleScroll, { passive: true })
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      window.removeEventListener("scroll", handleScroll)
    }
  }, [revealNav])

  useEffect(() => {
    if (!mobileNavOpen) return
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = prev
    }
  }, [mobileNavOpen])

  useEffect(() => {
    const onLogout = () => {
      lastScrolledRef.current = false
      setScrolled(false)
      setOpenUser(false)
      setMobileNavOpen(false)
    }
    window.addEventListener(AUTH_LOGOUT_EVENT, onLogout)
    return () => window.removeEventListener(AUTH_LOGOUT_EVENT, onLogout)
  }, [])

  const loadUnreadCounters = async (uid?: string) => {
    if (!uid) {
      setUnreadNotifCount(0)
      return
    }
    try {
      const allUnread = await pb.collection("account_notifications").getFullList<AccountNotification>({
        filter: `user_id = "${uid}" && is_read = false`,
        fields: "id,title,type,is_read",
      })
      setUnreadNotifCount(countUnreadNotificationsForDisplay(allUnread))
    } catch {
      setUnreadNotifCount(0)
    }
  }

  useEffect(() => {
    void loadUnreadCounters(user?.id)
  }, [user?.id, pathname])

  useEffect(() => {
    if (!user?.id) return
    const timer = window.setInterval(() => void loadUnreadCounters(user.id), 12000)
    return () => window.clearInterval(timer)
  }, [user?.id])

  useEffect(() => {
    const refreshBadges = () => void loadUnreadCounters(user?.id)
    window.addEventListener(ACCOUNT_NOTIFICATIONS_CHANGED_EVENT, refreshBadges)
    return () => window.removeEventListener(ACCOUNT_NOTIFICATIONS_CHANGED_EVENT, refreshBadges)
  }, [user?.id])

  if (pathname.startsWith("/admin")) return null

  const isHome = pathname === "/"
  const heroNav = isHome && !scrolled

  return (
    <>
      <div
        onMouseEnter={() => {
          setNavVisible(true)
          clearIdleHideTimer()
        }}
        onMouseLeave={() => scheduleNavHide()}
        onFocusCapture={() => {
          setNavVisible(true)
          scheduleNavHide()
        }}
        className={`fixed top-0 left-0 w-full z-[9999] transition-[transform,background-color,backdrop-filter,box-shadow,border-color] duration-300 ease-out ${
          navVisible || reduceMotion ? "translate-y-0" : "-translate-y-full pointer-events-none"
        } ${
          scrolled
            ? "border-b border-white/60 bg-white/30 shadow-[0_8px_32px_rgba(15,23,42,0.06)] backdrop-blur-2xl backdrop-saturate-150 supports-[backdrop-filter]:bg-white/20"
            : heroNav
              ? "border-b border-white/10 bg-black/15 backdrop-blur-md"
              : "border-b border-gray-200/50 bg-white/90 shadow-[0_1px_0_rgba(0,0,0,0.04)] backdrop-blur-md"
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-gray-300 bg-white text-gray-800 md:hidden"
              onClick={() => {
                setMobileNavOpen(true)
                setNavVisible(true)
                clearIdleHideTimer()
              }}
              aria-label={lang === "EN" ? "Open menu" : "Buka menu"}
            >
              <Menu className="h-5 w-5" />
            </button>
            <BrandMark href="/" variant="full" size="md" className="min-w-0" />
          </div>

          <div className="hidden md:flex gap-8 text-sm font-medium">
            {mainNavLinks.map((item) => (
              <Link key={item.href} href={item.href} className="group relative">
                <span
                  className={`transition ${
                    isActive(item.href) ? "text-black" : "text-gray-500 group-hover:text-black"
                  }`}
                >
                  {item.label}
                </span>
                <span
                  className={`absolute left-0 -bottom-1 h-[2px] bg-black transition-all duration-300 ${
                    isActive(item.href) ? "w-full" : "w-0 group-hover:w-full"
                  }`}
                />
              </Link>
            ))}
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-4">
            <button
              onClick={() => setLang(lang === "EN" ? "ID" : "EN")}
              className="flex items-center gap-1 text-sm text-gray-600 transition hover:text-black"
              aria-label={lang === "EN" ? "Switch language" : "Ganti bahasa"}
            >
              <Globe size={16} /> <span className="hidden sm:inline">{lang}</span>
            </button>

            {user ? (
              <Link href="/cart" className="relative cursor-pointer">
                <ShoppingCart size={20} />
                {cartCount > 0 && (
                  <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs px-1.5 rounded-full">
                    {cartCount}
                  </span>
                )}
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => (window.location.href = "/register")}
                className="relative cursor-pointer"
                aria-label={lang === "EN" ? "Register to use the cart" : "Daftar untuk menggunakan keranjang"}
              >
                <ShoppingCart size={20} />
              </button>
            )}

            {user ? (
              <Link
                href="/profile/notifications"
                className="relative cursor-pointer text-gray-700 transition hover:text-black"
                aria-label={lang === "EN" ? "Notifications" : "Notifikasi"}
              >
                <Bell size={20} strokeWidth={2} aria-hidden />
                {unreadNotifCount > 0 && (
                  <span className="absolute -top-2 -right-2 rounded-full bg-red-500 px-1.5 text-[10px] text-white">
                    {unreadNotifCount > 9 ? "9+" : unreadNotifCount}
                  </span>
                )}
              </Link>
            ) : null}

            <button
              type="button"
              onClick={() => void openWhatsAppChat({ lang })}
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 transition hover:bg-emerald-100"
              aria-label={lang === "EN" ? "Chat on WhatsApp" : "Chat lewat WhatsApp"}
              title={lang === "EN" ? "Chat on WhatsApp" : "Chat lewat WhatsApp"}
            >
              <MessageCircle className="h-5 w-5" />
            </button>

            {user ? (
              <div
                className="relative"
                onMouseEnter={() => setOpenUser(true)}
                onMouseLeave={() => setOpenUser(false)}
              >
                <div className="flex items-center gap-2 cursor-pointer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={
                      user.avatar
                        ? pbFile("users", user.id, user.avatar)
                        : `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name || "User")}`
                    }
                    className="w-8 h-8 rounded-full"
                    alt={user.name || "User"}
                  />
                  <span className="text-sm">{user.name}</span>
                </div>

                <div
                  className={`absolute right-0 mt-2 w-56 bg-white/90 backdrop-blur-xl shadow-xl rounded-xl p-3 transition-all duration-200 ${
                    openUser
                      ? "opacity-100 visible translate-y-0"
                      : "opacity-0 invisible -translate-y-2"
                  }`}
                >
                  <Link href="/profile" className="block rounded-lg px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 hover:text-black">
                    {lang === "EN" ? "Profile" : "Profil"}
                  </Link>
                  <Link href="/profile/orders" className="block rounded-lg px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 hover:text-black">
                    {lang === "EN" ? "My Orders" : "Pesanan Saya"}
                  </Link>
                  <Link href="/profile/wishlist" className="block rounded-lg px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 hover:text-black">
                    {lang === "EN" ? "Wishlist" : "Wishlist"}
                  </Link>
                  {String(user.role || "").toLowerCase() === "affiliate" ? (
                    <Link
                      href="/affiliate"
                      className="block rounded-lg px-3 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50"
                    >
                      {lang === "EN" ? "Affiliate dashboard" : "Dashboard Affiliate"}
                    </Link>
                  ) : null}
                  <div className="my-2 h-px bg-gray-200" />
                  <button
                    type="button"
                    onClick={() => {
                      setOpenUser(false)
                      setMobileNavOpen(false)
                      signOutToHome(router, setUser)
                    }}
                    className="block w-full rounded-lg px-3 py-2 text-left text-sm font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    {lang === "EN" ? "Logout" : "Keluar"}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <Link
                  href="/register"
                  onClick={() => setShowLogin(false)}
                  className="rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-900 transition hover:bg-gray-50 sm:px-3 sm:py-2 sm:text-sm"
                >
                  {lang === "EN" ? "Register" : "Daftar"}
                </Link>
                <button
                  type="button"
                  onClick={() => setShowLogin(true)}
                  className="rounded-lg bg-gray-900 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-black sm:px-3 sm:py-2 sm:text-sm"
                >
                  {lang === "EN" ? "Sign in" : "Masuk"}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {mobileNavOpen ? (
        <div className="fixed inset-0 z-[10001] md:hidden" role="dialog" aria-modal="true">
          <button
            type="button"
            className="absolute inset-0 bg-black/45"
            aria-label={lang === "EN" ? "Close menu" : "Tutup menu"}
            onClick={() => setMobileNavOpen(false)}
          />
          <nav className="absolute left-0 top-0 flex h-full w-[min(88vw,320px)] flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-4 py-4 pt-[max(1rem,env(safe-area-inset-top))]">
              <BrandMark href="/" variant="full" size="sm" />
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-gray-600 hover:bg-gray-100"
                aria-label={lang === "EN" ? "Close" : "Tutup"}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex flex-1 flex-col gap-1 overflow-y-auto p-3">
              {mainNavLinks.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileNavOpen(false)}
                  className={`rounded-xl px-4 py-3 text-base font-medium ${
                    isActive(item.href) ? "bg-gray-900 text-white" : "text-gray-800 hover:bg-gray-50"
                  }`}
                >
                  {item.label}
                </Link>
              ))}
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false)
                  void openWhatsAppChat({ lang })
                }}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900"
              >
                <MessageCircle className="h-4 w-4" />
                {lang === "EN" ? "WhatsApp" : "Chat WhatsApp"}
              </button>
            </div>
            <div className="border-t border-gray-100 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={() => setLang(lang === "EN" ? "ID" : "EN")}
                className="mb-2 flex w-full items-center justify-center gap-2 rounded-xl border border-gray-200 py-3 text-sm font-medium"
              >
                <Globe className="h-4 w-4" />
                {lang === "EN" ? "Bahasa Indonesia" : "English"}
              </button>
              {!user ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileNavOpen(false)
                    setShowLogin(true)
                  }}
                  className="w-full rounded-xl bg-gray-900 py-3 text-sm font-semibold text-white"
                >
                  {lang === "EN" ? "Sign in" : "Masuk"}
                </button>
              ) : null}
            </div>
          </nav>
        </div>
      ) : null}
    </>
  )
}
