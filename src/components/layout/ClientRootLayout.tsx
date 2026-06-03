"use client"

import { usePathname } from "next/navigation"
import { AppProvider } from "@/context/AppContext"
import { StoreIdentityProvider } from "@/context/StoreIdentityContext"
import { CartProvider } from "@/context/CartContext"
import { WishlistProvider } from "@/context/WishlistContext"
import Navbar from "@/components/Navbar"
import Footer from "@/components/Footer"
import Toast from "@/components/Toast"
import LoginModal from "@/components/LoginModal"
import StoreFavicon from "@/components/StoreFavicon"
import AffiliateRefCaptureBoundary from "@/components/AffiliateRefCaptureBoundary"
import PwaServiceWorkerRegister from "@/components/pwa/PwaServiceWorkerRegister"
import PwaInstallPrompt from "@/components/pwa/PwaInstallPrompt"
import { NavChromeProvider } from "@/context/NavChromeContext"

export default function ClientRootLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()

  const isAdmin = pathname.startsWith("/admin")
  const isCheckout = pathname.startsWith("/checkout")
  const isPrint = pathname.startsWith("/print")
  const isB2bPortalPage =
    pathname.startsWith("/b2b/catalog") || pathname.startsWith("/b2b/pending")
  const isProductDetail = /^\/products\/[^/]+$/.test(pathname)
  const isHome = pathname === "/"
  const showNavbar = !isAdmin && !isProductDetail && !isPrint && !isB2bPortalPage
  const showPwa = !isAdmin && !isPrint

  const mainTopPad =
    showNavbar && !isHome ? "pt-16 sm:pt-[4.25rem]" : ""

  return (
    <>
      {showPwa ? <PwaServiceWorkerRegister /> : null}
      <StoreIdentityProvider>
        <StoreFavicon />
        <AppProvider>
          <AffiliateRefCaptureBoundary />
          <CartProvider>
            <WishlistProvider>
            <NavChromeProvider>
            {showNavbar ? <Navbar /> : null}
            {!isAdmin && !isPrint ? <LoginModal /> : null}
            {!isPrint ? <Toast /> : null}

            <main
              className={
                isPrint
                  ? "min-h-0 bg-white"
                  : `min-h-screen pb-[env(safe-area-inset-bottom)] ${mainTopPad}`.trim()
              }
            >
              {children}
            </main>

            {!isAdmin && !isCheckout && !isPrint ? <Footer /> : null}
            {showPwa ? <PwaInstallPrompt /> : null}
            </NavChromeProvider>
            </WishlistProvider>
          </CartProvider>
        </AppProvider>
      </StoreIdentityProvider>
    </>
  )
}
