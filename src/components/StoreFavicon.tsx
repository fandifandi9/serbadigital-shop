"use client"

import { useEffect } from "react"
import { useStoreIdentity } from "@/context/StoreIdentityContext"

const FAVICON_RELS = ["icon", "shortcut icon", "apple-touch-icon"] as const

function applyFavicon(href: string) {
  document
    .querySelectorAll('link[rel="icon"], link[rel="shortcut icon"], link[rel="apple-touch-icon"]')
    .forEach((el) => el.remove())

  for (const rel of FAVICON_RELS) {
    const link = document.createElement("link")
    link.rel = rel
    link.href = href
    document.head.appendChild(link)
  }
}

/**
 * Ikon tab = logo toko via /api/favicon (sama sumber dengan admin, same-origin untuk browser).
 */
export default function StoreFavicon() {
  const { identity, ready } = useStoreIdentity()

  useEffect(() => {
    if (!ready) return
    const bust = identity.version ? `?v=${encodeURIComponent(identity.version)}` : `?t=${Date.now()}`
    applyFavicon(`/api/favicon${bust}`)
  }, [identity.logoUrl, identity.version, ready])

  return null
}
