"use client"

import { useCallback, useEffect, useState } from "react"
import { Smartphone, X } from "lucide-react"
import { usePathname } from "next/navigation"
import { useApp } from "@/context/AppContext"
import {
  type BeforeInstallPromptEvent,
  dismissPwaInstallPrompt,
  isPwaInstallDismissed,
  isPwaStandalone,
} from "@/lib/pwaInstall"

const IOS_DISMISS_KEY = "serbadigital_pwa_ios_hint_dismissed"

function isIosSafari(): boolean {
  if (typeof navigator === "undefined") return false
  return /iphone|ipad|ipod/i.test(navigator.userAgent)
}

function isIosHintDismissed(): boolean {
  try {
    return sessionStorage.getItem(IOS_DISMISS_KEY) === "1"
  } catch {
    return false
  }
}

function dismissIosHint(): void {
  try {
    sessionStorage.setItem(IOS_DISMISS_KEY, "1")
  } catch {
    /* ignore */
  }
}

export default function PwaInstallPrompt() {
  const { lang } = useApp()
  const pathname = usePathname()
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null)
  const [visible, setVisible] = useState(false)
  const [showIosHint, setShowIosHint] = useState(false)
  const [installing, setInstalling] = useState(false)

  const hiddenRoute =
    pathname.startsWith("/admin") || pathname.startsWith("/print") || pathname.startsWith("/checkout")

  useEffect(() => {
    if (hiddenRoute || isPwaStandalone() || isPwaInstallDismissed()) return

    let savedEvent: BeforeInstallPromptEvent | null = null

    const onBip = (e: Event) => {
      e.preventDefault()
      savedEvent = e as BeforeInstallPromptEvent
    }

    window.addEventListener("beforeinstallprompt", onBip)

    const t = window.setTimeout(() => {
      if (isPwaInstallDismissed()) return
      if (savedEvent) {
        setDeferred(savedEvent)
        setVisible(true)
      } else if (isIosSafari() && !isIosHintDismissed() && !isPwaStandalone()) {
        setShowIosHint(true)
      }
    }, 5000)

    return () => {
      window.removeEventListener("beforeinstallprompt", onBip)
      window.clearTimeout(t)
    }
  }, [hiddenRoute])

  useEffect(() => {
    const onInstalled = () => {
      setVisible(false)
      setDeferred(null)
      setShowIosHint(false)
    }
    window.addEventListener("appinstalled", onInstalled)
    return () => window.removeEventListener("appinstalled", onInstalled)
  }, [])

  const onLater = useCallback(() => {
    dismissPwaInstallPrompt()
    dismissIosHint()
    setVisible(false)
    setShowIosHint(false)
  }, [])

  const onInstall = useCallback(async () => {
    if (!deferred) return
    setInstalling(true)
    try {
      await deferred.prompt()
      const choice = await deferred.userChoice
      if (choice.outcome === "accepted") setVisible(false)
      else dismissPwaInstallPrompt()
    } catch {
      /* ignore */
    } finally {
      setInstalling(false)
      setDeferred(null)
    }
  }, [deferred])

  if (hiddenRoute || isPwaStandalone()) return null

  const showChromeBanner = visible && deferred
  const showIos = showIosHint && !deferred && !isIosHintDismissed()

  if (!showChromeBanner && !showIos) return null

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-[9990] flex justify-center p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
      role="region"
      aria-label={lang === "EN" ? "Install app" : "Pasang aplikasi"}
    >
      <div className="flex w-full max-w-lg flex-col gap-3 rounded-2xl border border-gray-700/80 bg-gray-900/95 px-4 py-3.5 text-white shadow-2xl backdrop-blur-md sm:flex-row sm:items-center sm:gap-4">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10">
            <Smartphone className="h-5 w-5" aria-hidden />
          </span>
          <p className="text-sm font-medium leading-snug text-white/95">
            {showChromeBanner
              ? lang === "EN"
                ? "Install the app for a better experience"
                : "Pasang aplikasi untuk pengalaman lebih nyaman"
              : lang === "EN"
                ? "On iPhone: tap Share, then “Add to Home Screen”."
                : "Di iPhone: ketuk Share, lalu “Add to Home Screen”."}
          </p>
        </div>
        <div className="flex shrink-0 items-center justify-end gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onLater}
            className="rounded-xl px-3 py-2 text-sm font-medium text-white/70 transition hover:text-white"
          >
            {lang === "EN" ? "Later" : "Nanti"}
          </button>
          {showChromeBanner ? (
            <button
              type="button"
              onClick={() => void onInstall()}
              disabled={installing}
              className="rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-gray-900 transition hover:bg-gray-100 disabled:opacity-60"
            >
              {installing ? "…" : lang === "EN" ? "Install" : "Pasang"}
            </button>
          ) : (
            <button
              type="button"
              onClick={onLater}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-white/70 hover:bg-white/10"
              aria-label={lang === "EN" ? "Close" : "Tutup"}
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
