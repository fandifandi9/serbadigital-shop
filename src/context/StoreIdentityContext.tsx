"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import {
  DEFAULT_STORE_IDENTITY,
  STORE_IDENTITY_CHANGED_EVENT,
  type StoreIdentity,
} from "@/lib/storeIdentity"

type StoreIdentityContextValue = {
  identity: StoreIdentity
  ready: boolean
  refresh: () => Promise<void>
}

const StoreIdentityContext = createContext<StoreIdentityContextValue | null>(null)

async function fetchStoreIdentity(): Promise<StoreIdentity> {
  const res = await fetch("/api/store-identity", { cache: "no-store" })
  if (!res.ok) return DEFAULT_STORE_IDENTITY
  const data = (await res.json()) as Partial<StoreIdentity>
  return {
    storeName: String(data.storeName || DEFAULT_STORE_IDENTITY.storeName).trim() || DEFAULT_STORE_IDENTITY.storeName,
    storeShortName:
      String(data.storeShortName || DEFAULT_STORE_IDENTITY.storeShortName).trim() ||
      DEFAULT_STORE_IDENTITY.storeShortName,
    logoUrl: data.logoUrl ? String(data.logoUrl) : null,
    version: data.version != null ? String(data.version) : "",
  }
}

export function StoreIdentityProvider({ children }: { children: ReactNode }) {
  const [identity, setIdentity] = useState<StoreIdentity>(DEFAULT_STORE_IDENTITY)
  const [ready, setReady] = useState(false)

  const refresh = useCallback(async () => {
    try {
      const next = await fetchStoreIdentity()
      setIdentity(next)
    } catch {
      setIdentity(DEFAULT_STORE_IDENTITY)
    } finally {
      setReady(true)
    }
  }, [])

  useEffect(() => {
    void refresh()
    const onChange = () => void refresh()
    window.addEventListener(STORE_IDENTITY_CHANGED_EVENT, onChange)
    return () => window.removeEventListener(STORE_IDENTITY_CHANGED_EVENT, onChange)
  }, [refresh])

  const value = useMemo(() => ({ identity, ready, refresh }), [identity, ready, refresh])

  return <StoreIdentityContext.Provider value={value}>{children}</StoreIdentityContext.Provider>
}

export function useStoreIdentity() {
  const ctx = useContext(StoreIdentityContext)
  if (!ctx) {
    return {
      identity: DEFAULT_STORE_IDENTITY,
      ready: false,
      refresh: async () => {},
    }
  }
  return ctx
}
