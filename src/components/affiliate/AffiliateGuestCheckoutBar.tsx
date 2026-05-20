"use client"

import { useApp } from "@/context/AppContext"
import { redirectToSignIn } from "@/lib/authNavigation"
import { getStoredAffiliateRef } from "@/lib/affiliateReferral"
import { useRouter } from "next/navigation"

type Props = {
  en?: boolean
}

/** Pengingat untuk tamu yang datang lewat link ?ref= */
export default function AffiliateGuestCheckoutBar({ en = false }: Props) {
  const { storefrontUser: user, setShowLogin } = useApp()
  const router = useRouter()
  const ref = getStoredAffiliateRef()

  if (user || !ref) return null

  const returnPath =
    typeof window !== "undefined"
      ? `${window.location.pathname}${window.location.search}`
      : "/products"

  const goAuth = (mode: "login" | "register") => {
    if (mode === "login") {
      redirectToSignIn(router, returnPath)
      return
    }
    const params = new URLSearchParams()
    params.set("next", returnPath)
    params.set("ref", ref)
    router.push(`/register?${params.toString()}`)
  }

  return (
    <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-950">
      <p className="font-semibold">
        {en ? "You opened an affiliate link" : "Anda membuka link affiliate"}
      </p>
      <p className="mt-1 text-emerald-900/90">
        {en
          ? `Sign in or register to continue. Referral code ${ref} will be saved for checkout.`
          : `Masuk atau daftar untuk lanjut belanja. Kode referral ${ref} akan disimpan saat checkout.`}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => goAuth("login")}
          className="rounded-lg bg-gray-900 px-4 py-2 text-xs font-semibold text-white hover:bg-gray-800"
        >
          {en ? "Sign in" : "Masuk"}
        </button>
        <button
          type="button"
          onClick={() => goAuth("register")}
          className="rounded-lg border border-emerald-300 bg-white px-4 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-50"
        >
          {en ? "Register" : "Daftar akun"}
        </button>
        <button
          type="button"
          onClick={() => {
            if (typeof window !== "undefined") {
              const path = `${window.location.pathname}${window.location.search}`
              redirectToSignIn(router, path)
            } else {
              setShowLogin(true)
            }
          }}
          className="text-xs font-medium text-emerald-800 underline"
        >
          {en ? "Sign in here" : "Masuk di sini"}
        </button>
      </div>
    </div>
  )
}
