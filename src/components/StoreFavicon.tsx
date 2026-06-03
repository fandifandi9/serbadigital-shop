"use client"

import { useEffect } from "react"
import { useStoreIdentity } from "@/context/StoreIdentityContext"
import { DEFAULT_STORE_IDENTITY } from "@/lib/storeIdentity"

const FAVICON_RELS = ["icon", "shortcut icon", "apple-touch-icon"] as const
const MANAGED_ATTR = "data-store-favicon"

function applyFavicon(href: string) {
  const selector = 'link[rel="icon"], link[rel="shortcut icon"], link[rel="apple-touch-icon"]'
  const existing = Array.from(document.querySelectorAll(selector)) as HTMLLinkElement[]

  for (const link of existing) {
    if (link.href !== href) link.href = href
  }

  for (const rel of FAVICON_RELS) {
    let link = document.querySelector(`link[${MANAGED_ATTR}="1"][rel="${rel}"]`) as HTMLLinkElement | null
    if (!link) {
      link = document.createElement("link")
      link.setAttribute(MANAGED_ATTR, "1")
      link.rel = rel
      document.head.appendChild(link)
    }
    link.href = href
  }
}

/**
 * Ikon tab = logo toko via /api/favicon (sama sumber dengan admin, same-origin untuk browser).
 */
export default function StoreFavicon() {
  const storeIdentity = useStoreIdentity()
  const identity = storeIdentity?.identity ?? DEFAULT_STORE_IDENTITY
  const ready = Boolean(storeIdentity?.ready)

  useEffect(() => {
    if (!ready) return
    const stamp = identity.version ? `v=${encodeURIComponent(identity.version)}` : `t=${Date.now()}`
    const base = identity.logoUrl || "/api/favicon"
    const href = `${base}${base.includes("?") ? "&" : "?"}${stamp}`
    applyFavicon(href)

    const observer = new MutationObserver(() => {
      applyFavicon(href)
    })
    observer.observe(document.head, { childList: true, subtree: true })

    return () => observer.disconnect()
  }, [identity.logoUrl, identity.version, ready])

  return null
}
