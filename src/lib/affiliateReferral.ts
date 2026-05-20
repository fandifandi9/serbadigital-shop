const REF_KEY = "serba_affiliate_ref"
const REF_AT_KEY = "serba_affiliate_ref_at"
/** 30 hari — cukup untuk calon pembeli yang kembali belakangan */
const REF_TTL_MS = 30 * 24 * 60 * 60 * 1000

function safeSet(key: string, value: string) {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(key, value)
  } catch {
    /* ignore */
  }
}

function safeGet(key: string): string | null {
  if (typeof window === "undefined") return null
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function safeRemove(key: string) {
  if (typeof window === "undefined") return
  try {
    window.localStorage.removeItem(key)
  } catch {
    /* ignore */
  }
}

/** Simpan kode referral (dari URL atau programatik). */
export function persistAffiliateRef(code: string) {
  const ref = String(code || "").trim()
  if (!ref) return
  safeSet(REF_KEY, ref)
  safeSet(REF_AT_KEY, String(Date.now()))
}

/** Parse ?ref= dari query string atau full URL. */
export function captureAffiliateRefFromUrl(search: string) {
  const ref = new URLSearchParams(search.startsWith("?") ? search : `?${search}`).get("ref")?.trim()
  if (ref) persistAffiliateRef(ref)
}

export function captureAffiliateRefFromHref(href: string) {
  try {
    const url = new URL(href, typeof window !== "undefined" ? window.location.origin : "http://localhost")
    const ref = url.searchParams.get("ref")?.trim()
    if (ref) persistAffiliateRef(ref)
  } catch {
    /* ignore */
  }
}

export function getStoredAffiliateRef(): string | null {
  const ref = safeGet(REF_KEY)?.trim()
  if (!ref) return null
  const at = Number(safeGet(REF_AT_KEY) || 0)
  if (at > 0 && Date.now() - at > REF_TTL_MS) {
    clearStoredAffiliateRef()
    return null
  }
  return ref
}

export function clearStoredAffiliateRef() {
  safeRemove(REF_KEY)
  safeRemove(REF_AT_KEY)
}

/** Tambahkan ?ref= ke path internal jika kode masih tersimpan. */
export function withAffiliateRefInUrl(path: string, ref?: string | null): string {
  const code = ref ?? getStoredAffiliateRef()
  if (!code) return path
  const [base, hash = ""] = path.split("#")
  const [pathname, query = ""] = base.split("?")
  const params = new URLSearchParams(query)
  if (!params.get("ref")) params.set("ref", code)
  const q = params.toString()
  return `${pathname}${q ? `?${q}` : ""}${hash ? `#${hash}` : ""}`
}
