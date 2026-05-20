"use client"

import { useEffect } from "react"
import { usePathname } from "next/navigation"

export default function PwaServiceWorkerRegister() {
  const pathname = usePathname()

  useEffect(() => {
    if (pathname.startsWith("/admin") || pathname.startsWith("/print")) return
    if (!("serviceWorker" in navigator)) return

    const register = async () => {
      try {
        await navigator.serviceWorker.register("/sw.js", { scope: "/" })
      } catch (err) {
        console.warn("[PWA] service worker registration failed", err)
      }
    }

    if (document.readyState === "complete") void register()
    else window.addEventListener("load", register, { once: true })
  }, [pathname])

  return null
}
