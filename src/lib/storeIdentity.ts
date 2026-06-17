import { BRAND_ICON_PATH, BRAND_NAME, BRAND_SHORT } from "@/lib/siteBrand"

export const STORE_IDENTITY_CHANGED_EVENT = "store-identity-changed"

export type StoreIdentity = {
  storeName: string
  storeShortName: string
  logoUrl: string | null
  /** Untuk cache-bust favicon setelah admin simpan logo. */
  version: string
}

export const DEFAULT_STORE_IDENTITY: StoreIdentity = {
  storeName: BRAND_NAME,
  storeShortName: BRAND_SHORT,
  logoUrl: null,
  version: "",
}

export function storeLogoSrc(identity: StoreIdentity): string {
  return identity.logoUrl || BRAND_ICON_PATH
}

/** Logo transparan (sama pipeline favicon) — navbar & admin sidebar. */
export function storeLogoApiUrl(identity: StoreIdentity, size = 128): string {
  const side = Math.min(512, Math.max(16, Math.round(size)))
  const stamp = identity.version ? `v=${encodeURIComponent(identity.version)}` : `t=${Date.now()}`
  if (identity.logoUrl) return `/api/store-logo?size=${side}&${stamp}`
  return BRAND_ICON_PATH
}

/** Favicon tab browser — selalu PNG transparan, admin & public sama. */
export function faviconApiUrl(identity: StoreIdentity, size = 32): string {
  const side = Math.min(512, Math.max(16, Math.round(size)))
  const stamp = identity.version ? `v=${encodeURIComponent(identity.version)}` : `t=${Date.now()}`
  return `/api/favicon?size=${side}&${stamp}`
}

export function notifyStoreIdentityChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(STORE_IDENTITY_CHANGED_EVENT))
  }
}
