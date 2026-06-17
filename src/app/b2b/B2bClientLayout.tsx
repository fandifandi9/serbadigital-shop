"use client"

import { useEffect, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import { useApp } from "@/context/AppContext"
import { pocketBaseAuthorizationHeader } from "@/lib/pocketbase"
import { fetchAffiliateProfileByUser } from "@/lib/affiliate"
import type { B2bApplication, B2bProfile } from "@/lib/b2b"
import Link from "next/link"

function isPublicB2bPath(pathname: string): boolean {
  return pathname === "/b2b" || pathname === "/b2b/apply" || pathname.startsWith("/b2b/apply/")
}

export default function B2bClientLayout({ children }: { children: React.ReactNode }) {
  const { storefrontUser: user, ready, setShowLogin } = useApp()
  const router = useRouter()
  const pathname = usePathname()
  const [checking, setChecking] = useState(true)

  const isPublic = isPublicB2bPath(pathname)

  useEffect(() => {
    if (!ready) return
    if (!user?.id) {
      if (!isPublic) {
        setShowLogin(true)
        router.replace("/b2b")
      }
      setChecking(false)
      return
    }

    const guard = async () => {
      const role = String(user.role || "").toLowerCase()
      if (role === "affiliate") {
        router.replace("/affiliate")
        return
      }

      const affProfile = await fetchAffiliateProfileByUser(user.id)
      if (affProfile?.status === "active") {
        router.replace("/affiliate")
        return
      }

      const auth = pocketBaseAuthorizationHeader()
      let b2bProfile: B2bProfile | null = null
      let pending: B2bApplication | null = null

      if (auth) {
        const statusRes = await fetch("/api/b2b/status", { headers: { Authorization: auth } })
        if (statusRes.ok) {
          const data = (await statusRes.json()) as {
            profile?: B2bProfile | null
            pending?: B2bApplication | null
          }
          b2bProfile = data.profile ?? null
          pending = data.pending ?? null
        }
      }

      if (b2bProfile?.status === "active") {
        if (pathname === "/b2b/apply" || pathname === "/b2b/pending") {
          router.replace("/b2b/catalog")
          return
        }
        setChecking(false)
        return
      }

      if (pending && pathname !== "/b2b/pending" && pathname !== "/b2b/apply") {
        router.replace("/b2b/pending")
        return
      }

      if (!b2bProfile && !pending && pathname.startsWith("/b2b/catalog")) {
        router.replace("/b2b/apply")
        return
      }

      setChecking(false)
    }

    void guard()
  }, [ready, user?.id, user?.role, pathname, router, setShowLogin, isPublic])

  if (!ready || checking) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-sm text-gray-500">
        Memuat…
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {user && (pathname.startsWith("/b2b/catalog") || pathname === "/b2b/pending") ? (
        <header className="border-b border-gray-200 bg-white">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
            <Link href="/b2b/catalog" className="text-sm font-bold tracking-wide text-gray-900">
              Katalog Mitra B2B
            </Link>
            <nav className="flex items-center gap-4 text-sm">
              <Link href="/b2b/catalog" className="text-gray-600 hover:text-gray-900">
                Katalog
              </Link>
              <Link href="/" className="text-gray-500 hover:text-gray-900">
                Toko
              </Link>
            </nav>
          </div>
        </header>
      ) : null}
      {children}
    </div>
  )
}
