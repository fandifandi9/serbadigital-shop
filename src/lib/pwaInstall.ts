export const PWA_DISMISS_KEY = "serbadigital_pwa_install_dismissed"
const DISMISS_DAYS = 7

export function isPwaStandalone(): boolean {
  if (typeof window === "undefined") return false
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

export function isPwaInstallDismissed(): boolean {
  if (typeof window === "undefined") return true
  try {
    const raw = localStorage.getItem(PWA_DISMISS_KEY)
    if (!raw) return false
    const ts = Number(raw)
    if (!Number.isFinite(ts)) return false
    return Date.now() - ts < DISMISS_DAYS * 24 * 60 * 60 * 1000
  } catch {
    return false
  }
}

export function dismissPwaInstallPrompt(): void {
  try {
    localStorage.setItem(PWA_DISMISS_KEY, String(Date.now()))
  } catch {
    /* ignore */
  }
}

export type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>
}
