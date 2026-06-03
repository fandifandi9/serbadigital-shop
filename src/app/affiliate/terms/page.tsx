"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import DOMPurify from "dompurify"
import { useApp } from "@/context/AppContext"
import { pb } from "@/lib/pocketbase"
import {
  AFFILIATE_COLLECTIONS,
  fetchAffiliateProfileByUser,
  fetchCurrentPayoutTerms,
  payoutCycleLabel,
  type AffiliatePayoutTerms,
  type AffiliateProfile,
} from "@/lib/affiliate"

export default function AffiliateTermsPage() {
  const { storefrontUser: user, lang } = useApp()
  const router = useRouter()
  const en = lang === "EN"

  const [profile, setProfile] = useState<AffiliateProfile | null>(null)
  const [terms, setTerms] = useState<AffiliatePayoutTerms | null>(null)
  const [agreed, setAgreed] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!user?.id) return
    void fetchAffiliateProfileByUser(user.id).then(setProfile)
    void fetchCurrentPayoutTerms().then(setTerms)
  }, [user?.id])

  const accept = async () => {
    if (!profile?.id || !terms || !agreed) return
    setSaving(true)
    try {
      await pb.collection(AFFILIATE_COLLECTIONS.profiles).update(profile.id, {
        payout_terms_status: "accepted",
        payout_terms_version: terms.version ?? 1,
        payout_terms_accepted_at: new Date().toISOString(),
      })
      router.replace("/affiliate")
    } catch (err) {
      alert((err as { message?: string })?.message || "Gagal menyimpan")
    } finally {
      setSaving(false)
    }
  }

  if (!terms) {
    return (
      <p className="rounded-2xl border border-gray-200 bg-white p-8 text-sm text-gray-500">
        {en ? "Payout terms not configured yet." : "Syarat pencairan belum diatur admin."}
      </p>
    )
  }

  const alreadyAccepted =
    profile?.payout_terms_status === "accepted" &&
    (profile.payout_terms_version ?? 0) >= (terms.version ?? 1)
  const sanitizedTermsHtml = useMemo(
    () =>
      DOMPurify.sanitize(terms.content || "", {
        USE_PROFILES: { html: true },
        FORBID_TAGS: ["script", "iframe", "object", "embed", "style"],
        FORBID_ATTR: ["onerror", "onload", "onclick", "onmouseover"],
      }),
    [terms.content],
  )

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h2 className="text-xl font-bold">{terms.title || (en ? "Payout terms" : "Syarat pencairan")}</h2>
        <p className="mt-1 text-sm text-gray-500">v{terms.version}</p>
      </div>

      <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
        <ul className="mb-6 space-y-2 text-sm text-gray-700">
          <li>
            {en ? "Minimum payout" : "Minimum pencairan"}: Rp{" "}
            {(Number(terms.min_payout) || 0).toLocaleString("id-ID")}
          </li>
          <li>
            {en ? "Schedule" : "Jadwal"}: {payoutCycleLabel(terms.payout_cycle, lang)}
          </li>
          <li>
            {en ? "Hold period" : "Masa tunggu"}: {terms.hold_days} {en ? "days after sale" : "hari setelah penjualan"}
          </li>
        </ul>
        <div
          className="prose prose-sm max-w-none text-gray-700"
          dangerouslySetInnerHTML={{ __html: sanitizedTermsHtml }}
        />
      </div>

      {alreadyAccepted ? (
        <p className="text-sm font-medium text-emerald-700">
          {en ? "You have accepted the current terms." : "Anda sudah menyetujui syarat aktif."}
        </p>
      ) : (
        <>
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-1" />
            <span>
              {en
                ? "I have read and agree to the payout terms set by Serbadigital."
                : "Saya telah membaca dan menyetujui syarat pencairan yang ditetapkan Serbadigital."}
            </span>
          </label>
          <button
            type="button"
            disabled={!agreed || saving}
            onClick={() => void accept()}
            className="rounded-xl bg-gray-900 px-6 py-3 text-sm font-semibold text-white disabled:opacity-50"
          >
            {saving ? (en ? "Saving..." : "Menyimpan...") : en ? "Accept & continue" : "Setujui & lanjutkan"}
          </button>
        </>
      )}
    </div>
  )
}
