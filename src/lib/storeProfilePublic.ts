export type PublicStoreProfile = {
  store_name: string
  store_address: string
  store_phone: string
  store_email: string
  social_instagram: string
  social_facebook: string
  social_tiktok: string
  social_youtube: string
  social_whatsapp: string
}

const FALLBACK: PublicStoreProfile = {
  store_name: "SERBADIGITAL.ID",
  store_address: "",
  store_phone: "",
  store_email: "",
  social_instagram: "",
  social_facebook: "",
  social_tiktok: "",
  social_youtube: "",
  social_whatsapp: "",
}

let cache: PublicStoreProfile | null = null
let cacheAt = 0
const CACHE_MS = 2 * 60 * 1000

/** Profil toko untuk UI publik — via API server (hindari rules PB di browser). */
export async function fetchPublicStoreProfile(): Promise<PublicStoreProfile> {
  if (cache && Date.now() - cacheAt < CACHE_MS) return cache
  try {
    const res = await fetch("/api/store-profile", { cache: "no-store" })
    if (!res.ok) return FALLBACK
    const data = (await res.json()) as PublicStoreProfile
    cache = { ...FALLBACK, ...data }
    cacheAt = Date.now()
    return cache
  } catch {
    return FALLBACK
  }
}

export function whatsAppLinkFromProfile(profile: Pick<PublicStoreProfile, "social_whatsapp">): string {
  const digits = String(profile.social_whatsapp || "").replace(/\D/g, "")
  return digits ? `https://wa.me/${digits}` : ""
}
