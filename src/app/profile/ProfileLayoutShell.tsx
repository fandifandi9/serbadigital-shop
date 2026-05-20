"use client"

import { useEffect } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useApp } from "@/context/AppContext"
import { redirectToSignIn } from "@/lib/authNavigation"
import { pbFile } from "@/lib/pbImage"
import {
  Bell,
  Heart,
  Link2,
  MapPin,
  Package,
  Settings,
  User2,
} from "lucide-react"

const MENU_BASE = [
  { href: "/profile/orders", label: "Riwayat Pesanan", Icon: Package },
  { href: "/profile/addresses", label: "Alamat Saya", Icon: MapPin },
  { href: "/profile/account", label: "Informasi Akun", Icon: User2 },
  { href: "/profile/wishlist", label: "Wishlist", Icon: Heart },
  { href: "/profile/notifications", label: "Notifikasi", Icon: Bell },
] as const

const AFFILIATE_MENU = {
  href: "/affiliate",
  label: "Portal Affiliate",
  Icon: Link2,
} as const

const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`)

export default function ProfileLayoutShell({ children }: { children: React.ReactNode }) {
  const { storefrontUser: user, lang, ready } = useApp()
  const pathname = usePathname()
  const router = useRouter()

  useEffect(() => {
    if (!ready) return
    if (!user) redirectToSignIn(router)
  }, [ready, user, router])

  if (!ready || !user) {
    return null
  }

  const name = user.name || "User"
  const email = user.email || "-"

  const totalOrders = (user as unknown as { total_orders?: number }).total_orders
  const totalSpent = (user as unknown as { total_spent?: number | string }).total_spent
  const loyaltyPoints = (user as unknown as { loyalty_points?: number }).loyalty_points

  const avatarUrl = user.avatar
    ? pbFile("users", user.id, user.avatar)
    : `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}`

  const isAffiliate = String(user.role || "").toLowerCase() === "affiliate"
  const menu = isAffiliate ? [...MENU_BASE.slice(0, 1), AFFILIATE_MENU, ...MENU_BASE.slice(1)] : [...MENU_BASE]

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="mx-auto max-w-7xl px-6 pb-24 pt-10">
        <div className="mb-6 text-sm text-gray-400">
          <Link href="/" className="hover:text-gray-700">
            Beranda
          </Link>
          <span className="mx-2">›</span>
          <span className="text-gray-700">Profil Saya</span>
        </div>

        <div className="grid gap-8 lg:grid-cols-[360px_1fr]">
          <aside className="space-y-6">
            <div className="overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-sm">
              <div className="h-28 bg-gradient-to-r from-amber-100 to-stone-200" />
              <div className="relative px-6 pb-6">
                <div className="-mt-10 inline-flex rounded-full bg-white p-1 shadow-sm">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={avatarUrl} alt={name} className="h-20 w-20 rounded-full object-cover" />
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <div className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-700">
                    <Settings className="h-4 w-4" />
                    Member
                  </div>
                </div>

                <div className="mt-4 text-2xl font-bold text-gray-900">{name}</div>
                <div className="mt-1 text-sm text-gray-500">{email}</div>

                <div className="mt-6 grid grid-cols-3 gap-3">
                  <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4 text-center">
                    <div className="text-lg font-bold text-gray-900">{totalOrders ?? "-"}</div>
                    <div className="text-xs text-gray-500">Total Pesanan</div>
                  </div>
                  <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4 text-center">
                    <div className="text-lg font-bold text-gray-900">{totalSpent ?? "-"}</div>
                    <div className="text-xs text-gray-500">Total Belanja</div>
                  </div>
                  <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4 text-center">
                    <div className="text-lg font-bold text-gray-900">{loyaltyPoints ?? "-"}</div>
                    <div className="text-xs text-gray-500">Poin</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-3xl border border-gray-100 bg-white p-4 shadow-sm">
              <div className="px-2 pb-2 text-xs font-semibold uppercase tracking-[0.18em] text-gray-400">
                Menu Akun
              </div>
              <div className="space-y-2">
                {menu.map(({ href, label, Icon }) => {
                  const active = isActive(pathname, href)
                  return (
                    <Link
                      key={href}
                      href={href}
                      className={`flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold transition ${
                        active ? "bg-gray-900 text-white" : "bg-white text-gray-700 hover:bg-gray-50"
                      }`}
                    >
                      <span
                        className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${active ? "bg-white/10" : "bg-gray-100"}`}
                      >
                        <Icon className={`h-5 w-5 ${active ? "text-white" : "text-gray-600"}`} />
                      </span>
                      {label}
                    </Link>
                  )
                })}

                <button
                  type="button"
                  onClick={() => router.push("/products")}
                  className="mt-2 w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Lanjut Belanja
                </button>
              </div>
            </div>
          </aside>

          <section className="rounded-3xl border border-gray-100 bg-white shadow-sm">{children}</section>
        </div>
      </div>
    </div>
  )
}
