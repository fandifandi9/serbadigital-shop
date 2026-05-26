export const PWA_DISMISS_KEY = "serbadigital_pwa_install_dismissed"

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
    return sessionStorage.getItem(PWA_DISMISS_KEY) === "1"
  } catch {
    return false
  }
}

export function dismissPwaInstallPrompt(): void {
  try {
    sessionStorage.setItem(PWA_DISMISS_KEY, "1")
  } catch {
    /* ignore */
  }
}

export type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>
}
