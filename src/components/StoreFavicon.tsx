"use client"

import { useEffect } from "react"
import { useStoreIdentity } from "@/context/StoreIdentityContext"
import { DEFAULT_STORE_IDENTITY, faviconApiUrl } from "@/lib/storeIdentity"

const FAVICON_RELS = ["icon", "shortcut icon", "apple-touch-icon"] as const
const MANAGED_ATTR = "data-store-favicon"

function applyFavicon(href: string) {
  const selector = 'link[rel="icon"], link[rel="shortcut icon"], link[rel="apple-touch-icon"]'
  const existing = Array.from(document.querySelectorAll(selector)) as HTMLLinkElement[]

  for (const link of existing) {
    if (link.getAttribute(MANAGED_ATTR) !== "1" && link.href !== href) {
      link.href = href
      link.type = "image/png"
    }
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
    link.type = "image/png"
  }
}

/** Ikon tab — selalu /api/favicon (PNG transparan), admin & toko konsisten. */
export default function StoreFavicon() {
  const storeIdentity = useStoreIdentity()
  const identity = storeIdentity?.identity ?? DEFAULT_STORE_IDENTITY
  const ready = Boolean(storeIdentity?.ready)

  useEffect(() => {
    if (!ready) return
    const href = faviconApiUrl(identity, 32)
    applyFavicon(href)

    const observer = new MutationObserver(() => {
      applyFavicon(href)
    })
    observer.observe(document.head, { childList: true, subtree: true })

    return () => observer.disconnect()
  }, [identity.version, identity.logoUrl, ready])

  return null
}
