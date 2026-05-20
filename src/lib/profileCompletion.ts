const SKIP_KEY_PREFIX = "profile_onboarding_skipped_v1:"

export function profileOnboardingSkipped(userId: string): boolean {
  if (typeof window === "undefined" || !userId) return false
  try {
    return window.localStorage.getItem(`${SKIP_KEY_PREFIX}${userId}`) === "1"
  } catch {
    return false
  }
}

export function markProfileOnboardingSkipped(userId: string) {
  if (typeof window === "undefined" || !userId) return
  try {
    window.localStorage.setItem(`${SKIP_KEY_PREFIX}${userId}`, "1")
  } catch {
    /* ignore */
  }
}

/** Perlu halaman lengkapi profil (belum ada nomor HP). */
export function needsProfileOnboarding(userId: string, phone?: string | null): boolean {
  if (!userId) return false
  if (profileOnboardingSkipped(userId)) return false
  return !String(phone || "").trim()
}
