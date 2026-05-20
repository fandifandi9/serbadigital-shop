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

export function notifyStoreIdentityChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(STORE_IDENTITY_CHANGED_EVENT))
  }
}
