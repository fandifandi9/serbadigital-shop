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

export default function ClientRootLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()

  const isAdmin = pathname.startsWith("/admin")
  const isCheckout = pathname.startsWith("/checkout")
  const isPrint = pathname.startsWith("/print")
  const isProductDetail = /^\/products\/[^/]+$/.test(pathname)
  const showNavbar = !isAdmin && !isProductDetail && !isPrint
  const showPwa = !isAdmin && !isPrint

  return (
    <>
      <StoreFavicon />
      {showPwa ? <PwaServiceWorkerRegister /> : null}
      <StoreIdentityProvider>
        <AppProvider>
          <AffiliateRefCaptureBoundary />
          <CartProvider>
            <WishlistProvider>
            {showNavbar ? <Navbar /> : null}
            {!isAdmin && !isPrint ? <LoginModal /> : null}
            {!isPrint ? <Toast /> : null}

            <main
              className={
                isPrint
                  ? "min-h-0 bg-white"
                  : showNavbar
                    ? "min-h-screen pt-20 pb-[env(safe-area-inset-bottom)]"
                    : "min-h-screen pb-[env(safe-area-inset-bottom)]"
              }
            >
              {children}
            </main>

            {!isAdmin && !isCheckout && !isPrint ? <Footer /> : null}
            {showPwa ? <PwaInstallPrompt /> : null}
            </WishlistProvider>
          </CartProvider>
        </AppProvider>
      </StoreIdentityProvider>
    </>
  )
}
