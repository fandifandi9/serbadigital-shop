"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { pb } from "@/lib/pocketbase"
import { ADMIN_DISCUSSIONS_SEEN_EVENT, countAdminDiscussionUnread } from "@/lib/adminDiscussionUnread"
import { ADMIN_ACTIVITY_CHANGED_EVENT } from "@/lib/adminActivity"
import {
  adminModuleFromPath,
  countAllAdminModuleUnread,
  markAdminModuleActivitiesRead,
} from "@/lib/adminModuleNotifications"
import { readAdminSidebarCollapsed, writeAdminSidebarCollapsed } from "@/lib/adminLayoutStorage"
import BrandMark from "@/components/brand/BrandMark"
import { useApp } from "@/context/AppContext"
import {
  BarChart3,
  Bell,
  ChevronDown,
  CreditCard,
  Globe,
  ImageIcon,
  LayoutDashboard,
  LogOut,
  Mail,
  MessageSquare,
  Package,
  PanelLeft,
  PanelLeftClose,
  PlusCircle,
  Printer,
  Settings,
  Shapes,
  ShoppingCart,
  Store,
  TicketPercent,
  Truck,
  Users,
  type LucideIcon,
} from "lucide-react"

type MenuItem = { name: string; href: string; icon: LucideIcon }

const mainMenu: MenuItem[] = [
  { name: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { name: "Pesanan", href: "/admin/orders", icon: ShoppingCart },
  { name: "Ongkir", href: "/admin/shipping", icon: Truck },
  { name: "Affiliate", href: "/admin/affiliate", icon: Store },
  { name: "Mitra B2B", href: "/admin/b2b", icon: Package },
  { name: "Pelanggan", href: "/admin/customers", icon: Users },
  { name: "Laporan", href: "/admin/reports", icon: BarChart3 },
  { name: "Ulasan", href: "/admin/reviews", icon: MessageSquare },
  { name: "Diskusi", href: "/admin/discussions", icon: MessageSquare },
  { name: "Voucher", href: "/admin/vouchers", icon: TicketPercent },
  { name: "Notifikasi user", href: "/admin/notifications", icon: Bell },
  { name: "Email", href: "/admin/email", icon: Mail },
]

const settingsChildren: MenuItem[] = [
  { name: "Hero beranda", href: "/admin/hero", icon: ImageIcon },
  { name: "Profil toko", href: "/admin/settings", icon: Settings },
  { name: "Label pengiriman", href: "/admin/settings/shipping-label", icon: Printer },
  { name: "Pembayaran (gateway)", href: "/admin/settings/payment", icon: CreditCard },
  { name: "Ekspedisi", href: "/admin/settings/expeditions", icon: Truck },
]

function isPathActive(pathname: string, href: string) {
  if (href === "/admin") return pathname === "/admin"
  return pathname === href || pathname.startsWith(`${href}/`)
}

function navItemClass(active: boolean, collapsed: boolean) {
  const base = collapsed
    ? "flex items-center justify-center rounded-xl p-2.5 transition"
    : "flex items-center justify-between rounded-xl px-3 py-2.5 text-sm transition"
  if (active) {
    return `${base} bg-white text-slate-900 shadow-sm ${collapsed ? "" : "border-l-4 border-orange-500 pl-2"}`
  }
  return `${base} text-slate-400 hover:bg-white/10 hover:text-white`
}

function subNavItemClass(active: boolean) {
  return `flex items-center gap-2.5 rounded-lg py-2 pl-9 pr-3 text-sm transition ${
    active ? "bg-white/15 font-medium text-white" : "text-slate-400 hover:bg-white/10 hover:text-white"
  }`
}

function moduleBadgeClass(active: boolean) {
  return `min-w-[1.25rem] rounded-full px-1.5 py-0.5 text-center text-[10px] font-bold leading-none ${
    active ? "bg-slate-900 text-white" : "bg-amber-500 text-white"
  }`
}

function moduleBadgeForHref(
  href: string,
  counts: { orders: number; affiliate: number; distributor: number; discussions: number },
  active: boolean,
) {
  let count = 0
  if (href === "/admin/orders") count = counts.orders
  else if (href === "/admin/affiliate") count = counts.affiliate
  else if (href === "/admin/distributor") count = counts.distributor
  else if (href === "/admin/discussions") count = counts.discussions
  else return null
  if (count <= 0) return null
  return <span className={moduleBadgeClass(active)}>{count > 99 ? "99+" : count}</span>
}

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const path = usePathname()
  const router = useRouter()
  const { user, setUser, ready } = useApp()
  const [moduleUnread, setModuleUnread] = useState({
    orders: 0,
    affiliate: 0,
    distributor: 0,
    discussions: 0,
  })
  const inSettings = path.startsWith("/admin/settings") || path.startsWith("/admin/hero")
  const [settingsOpen, setSettingsOpen] = useState(inSettings)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  const isLoginPage = path === "/admin/login"
  const isAdmin = user?.role === "admin"

  useEffect(() => {
    if (inSettings) setSettingsOpen(true)
  }, [inSettings])

  useEffect(() => {
    setSidebarCollapsed(readAdminSidebarCollapsed())
  }, [])

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev
      writeAdminSidebarCollapsed(next)
      return next
    })
  }

  useEffect(() => {
    if (!ready) return
    if (!isLoginPage && !isAdmin) router.replace("/admin/login")
  }, [isAdmin, isLoginPage, ready, router])

  useEffect(() => {
    if (!ready || !isAdmin || isLoginPage) {
      setModuleUnread({ orders: 0, affiliate: 0, distributor: 0, discussions: 0 })
      return
    }
    const loadUnread = async () => {
      try {
        const [rows, moduleCounts] = await Promise.all([
          pb.collection("product_discussions").getFullList({
            sort: "-updated,-created",
            fields: "id,updated,created,admin_seen,admin_reply,status,user_id,user_name,guest_contact_method,guest_contact_value",
          }),
          countAllAdminModuleUnread(),
        ])
        const discussionCount = countAdminDiscussionUnread(rows || [])
        setModuleUnread({
          ...moduleCounts,
          discussions: discussionCount,
        })
      } catch {
        setModuleUnread({ orders: 0, affiliate: 0, distributor: 0, discussions: 0 })
      }
    }
    void loadUnread()
    const onSeen = () => void loadUnread()
    window.addEventListener(ADMIN_DISCUSSIONS_SEEN_EVENT, onSeen)
    window.addEventListener(ADMIN_ACTIVITY_CHANGED_EVENT, onSeen)
    const timer = window.setInterval(() => void loadUnread(), 5000)
    return () => {
      window.removeEventListener(ADMIN_DISCUSSIONS_SEEN_EVENT, onSeen)
      window.removeEventListener(ADMIN_ACTIVITY_CHANGED_EVENT, onSeen)
      window.clearInterval(timer)
    }
  }, [ready, isAdmin, isLoginPage, path])

  useEffect(() => {
    if (!ready || !isAdmin || isLoginPage) return
    const module = adminModuleFromPath(path)
    if (!module) return
    void (async () => {
      try {
        await markAdminModuleActivitiesRead(module)
        window.dispatchEvent(new CustomEvent(ADMIN_ACTIVITY_CHANGED_EVENT))
      } catch {
        /* ignore */
      }
    })()
  }, [path, ready, isAdmin, isLoginPage])

  const handleLogout = () => {
    pb.authStore.clear()
    setUser(null)
    router.push("/admin/login")
  }

  if (isLoginPage) return <>{children}</>

  if (!ready || !isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4f5f7]">
        <p className="text-sm text-slate-500">Memeriksa akses admin...</p>
      </div>
    )
  }

  const settingsParentActive = inSettings
  const sidebarW = sidebarCollapsed ? "w-[4.5rem]" : "w-64"
  const mainPl = sidebarCollapsed ? "lg:pl-[4.5rem]" : "lg:pl-64"
  const navPad = sidebarCollapsed ? "px-2" : "px-3"

  return (
    <div className="h-screen overflow-hidden bg-[#f4f5f7] text-slate-900">
      <aside
        className={`fixed inset-y-0 left-0 z-30 hidden h-screen flex-col border-r border-slate-800/80 bg-[#0f172a] transition-[width] duration-200 ease-out lg:flex ${sidebarW}`}
      >
        <div
          className={`flex shrink-0 items-center border-b border-white/10 ${sidebarCollapsed ? "justify-center px-2 py-4" : "gap-2 px-4 py-4"}`}
        >
          <button
            type="button"
            onClick={toggleSidebar}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-slate-300 transition hover:bg-white/10 hover:text-white"
            aria-label={sidebarCollapsed ? "Buka sidebar" : "Lipat sidebar"}
          >
            {sidebarCollapsed ? <PanelLeft size={20} /> : <PanelLeftClose size={20} />}
          </button>
          {!sidebarCollapsed && (
            <div className="min-w-0 flex-1">
              <BrandMark href="/admin" variant="short" size="sm" inverted showText />
              <p className="mt-0.5 text-xs text-slate-400">Admin</p>
            </div>
          )}
          {sidebarCollapsed ? (
            <BrandMark href="/admin" showText={false} size="sm" className="mt-1" />
          ) : null}
        </div>

        <nav
          className={`min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain py-3 ${navPad}`}
          aria-label="Menu admin"
        >
          <div className="space-y-1">
            {mainMenu.map((item) => {
              const Icon = item.icon
              const active = isPathActive(path, item.href)
              const badge = moduleBadgeForHref(item.href, moduleUnread, active)
              return (
                <Link key={item.href} href={item.href} title={sidebarCollapsed ? item.name : undefined}>
                  <div className={`relative ${navItemClass(active, sidebarCollapsed)}`}>
                    {sidebarCollapsed ? (
                      <>
                        <Icon size={20} className="shrink-0" />
                        {badge ? (
                          <span className="absolute -right-0.5 -top-0.5 size-2 rounded-full bg-amber-500" />
                        ) : null}
                      </>
                    ) : (
                      <>
                        <div className="flex min-w-0 items-center gap-3">
                          <Icon size={18} className="shrink-0" />
                          <span className="truncate">{item.name}</span>
                        </div>
                        {badge}
                      </>
                    )}
                  </div>
                </Link>
              )
            })}

            {sidebarCollapsed ? (
              <Link href="/admin/settings" title="Pengaturan">
                <div className={navItemClass(settingsParentActive, true)}>
                  <Settings size={20} />
                </div>
              </Link>
            ) : (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setSettingsOpen((o) => !o)}
                  className={`${navItemClass(settingsParentActive, false)} w-full`}
                  aria-expanded={settingsOpen}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Settings size={18} className="shrink-0" />
                    <span className="truncate">Pengaturan</span>
                  </div>
                  <ChevronDown
                    size={16}
                    className={`shrink-0 text-slate-400 transition-transform ${settingsOpen ? "rotate-180" : ""}`}
                  />
                </button>
                {settingsOpen ? (
                  <div className="ml-4 mt-1 space-y-0.5 border-l border-white/10 pl-1">
                    {settingsChildren.map((child) => {
                      const ChildIcon = child.icon
                      const childActive =
                        child.href === "/admin/settings"
                          ? path === "/admin/settings"
                          : isPathActive(path, child.href)
                      return (
                        <Link key={child.href} href={child.href}>
                          <div className={subNavItemClass(childActive)}>
                            <ChildIcon size={15} className="shrink-0 opacity-80" />
                            <span className="truncate">{child.name}</span>
                          </div>
                        </Link>
                      )
                    })}
                  </div>
                ) : null}
              </div>
            )}
          </div>

          <div className={sidebarCollapsed ? "mt-4 space-y-1" : "mt-6 pb-2"}>
            {!sidebarCollapsed && (
              <p className="mb-2 px-2 text-xs font-medium uppercase tracking-[0.15em] text-slate-500">Produk</p>
            )}
            <div className="space-y-1">
              <Link href="/admin/products" title="Daftar Produk">
                <div className={navItemClass(path === "/admin/products", sidebarCollapsed)}>
                  {sidebarCollapsed ? (
                    <Package size={20} />
                  ) : (
                    <div className="flex items-center gap-3">
                      <Package size={18} />
                      <span>Daftar Produk</span>
                    </div>
                  )}
                </div>
              </Link>
              {!sidebarCollapsed && (
                <>
                  <Link href="/admin/categories">
                    <div className={navItemClass(path.startsWith("/admin/categories"), false)}>
                      <div className="flex items-center gap-3">
                        <Shapes size={18} />
                        <span>Kategori</span>
                      </div>
                    </div>
                  </Link>
                  <Link href="/admin/products/create">
                    <div className={navItemClass(path === "/admin/products/create", false)}>
                      <div className="flex items-center gap-3">
                        <PlusCircle size={18} />
                        <span>Tambah Produk</span>
                      </div>
                    </div>
                  </Link>
                </>
              )}
            </div>
          </div>
        </nav>

        <div className={`shrink-0 space-y-1 border-t border-white/10 py-3 ${navPad}`}>
          <button
            type="button"
            onClick={() => window.open("/", "_blank")}
            title="Kembali ke toko"
            className={`flex w-full text-slate-300 transition hover:bg-white/10 hover:text-white ${sidebarCollapsed ? "justify-center rounded-xl p-2.5" : "items-center gap-2 rounded-xl px-3 py-2 text-sm"}`}
          >
            <Globe size={sidebarCollapsed ? 20 : 16} />
            {!sidebarCollapsed && <span>Kembali ke toko</span>}
          </button>
          <button
            type="button"
            onClick={handleLogout}
            title="Logout"
            className={`flex w-full text-rose-300 transition hover:bg-rose-500/10 hover:text-rose-200 ${sidebarCollapsed ? "justify-center rounded-xl p-2.5" : "items-center gap-2 rounded-xl px-3 py-2 text-sm"}`}
          >
            <LogOut size={sidebarCollapsed ? 20 : 16} />
            {!sidebarCollapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

      <main className={`flex h-screen flex-col transition-[padding] duration-200 ease-out ${mainPl}`}>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</div>
        </div>
      </main>
    </div>
  )
}
