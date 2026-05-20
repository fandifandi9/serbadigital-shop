import { pb } from "@/lib/pocketbase"
import { getStoredAffiliateRef, withAffiliateRefInUrl } from "@/lib/affiliateReferral"

/** Membuka alur masuk dengan opsi kembali ke halaman sebelumnya. */
export const SIGN_IN_PATH = "/login"

const AUTH_RETURN_KEY = "serba_auth_return_to"

type RouterLike = { replace: (href: string) => void; push?: (href: string) => void }

export function isSafeInternalPath(path: string): boolean {
  const p = String(path || "").trim()
  if (!p.startsWith("/") || p.startsWith("//")) return false
  if (p.startsWith("/admin")) return false
  return true
}

export function setAuthReturnTo(path: string) {
  if (typeof window === "undefined" || !isSafeInternalPath(path)) return
  try {
    sessionStorage.setItem(AUTH_RETURN_KEY, path)
  } catch {
    /* ignore */
  }
}

export function getAuthReturnTo(): string | null {
  if (typeof window === "undefined") return null
  try {
    const v = sessionStorage.getItem(AUTH_RETURN_KEY)?.trim()
    return v && isSafeInternalPath(v) ? v : null
  } catch {
    return null
  }
}

export function consumeAuthReturnTo(): string | null {
  const v = getAuthReturnTo()
  if (typeof window !== "undefined") {
    try {
      sessionStorage.removeItem(AUTH_RETURN_KEY)
    } catch {
      /* ignore */
    }
  }
  return v
}

function go(router: RouterLike, href: string) {
  if (router.push) router.push(href)
  else router.replace(href)
}

/** Setelah login/daftar — kembali ke halaman semula, lengkapi profil (daftar baru), atau beranda. */
export function completeStorefrontAuthRedirect(
  router: RouterLike,
  role: string,
  options?: { preferAffiliateDashboard?: boolean; newAccount?: boolean }
) {
  const returnTo = options?.newAccount ? getAuthReturnTo() : consumeAuthReturnTo()

  if (options?.newAccount && role !== "admin") {
    const qs = returnTo ? `?next=${encodeURIComponent(returnTo)}` : ""
    router.replace(`/profile/complete${qs}`)
    return
  }

  if (options?.preferAffiliateDashboard && role === "affiliate" && !returnTo) {
    router.replace("/affiliate")
    return
  }

  if (returnTo) {
    go(router, returnTo)
    return
  }

  if (role === "affiliate") {
    go(router, "/affiliate")
    return
  }

  router.replace("/")
}

/** Halaman butuh login — simpan tujuan kembali + pertahankan ?ref= di URL login. */
export function redirectToSignIn(router: RouterLike, returnTo?: string) {
  const ref = getStoredAffiliateRef()
  let safe = returnTo && isSafeInternalPath(returnTo) ? returnTo : null
  if (safe && ref) safe = withAffiliateRefInUrl(safe, ref)
  if (safe) setAuthReturnTo(safe)

  const params = new URLSearchParams()
  if (safe) params.set("next", safe)
  if (ref) params.set("ref", ref)

  const qs = params.toString()
  const dest = qs ? `${SIGN_IN_PATH}?${qs}` : SIGN_IN_PATH
  if (router.push) router.push(dest)
  else router.replace(dest)
}

/** Setelah keluar: bersihkan sesi dan kembali ke beranda. */
export function signOutToHome(router: RouterLike, setUser: (user: null) => void) {
  pb.authStore.clear()
  setUser(null)
  router.replace("/")
}
