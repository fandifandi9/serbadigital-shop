"use client"

import { useEffect, useState } from "react"
import { Copy, Download } from "lucide-react"
import { useApp } from "@/context/AppContext"
import {
  affiliateReferralUrl,
  fetchAffiliateProfileByUser,
  fetchActiveCommissionRules,
  formatCommissionLabel,
  promoImageUrl,
  type AffiliateCommissionRule,
  type AffiliateProfile,
} from "@/lib/affiliate"

export default function AffiliatePromoPage() {
  const { storefrontUser: user, lang } = useApp()
  const en = lang === "EN"

  const [profile, setProfile] = useState<AffiliateProfile | null>(null)
  const [rules, setRules] = useState<AffiliateCommissionRule[]>([])

  useEffect(() => {
    if (!user?.id) return
    void fetchAffiliateProfileByUser(user.id).then(setProfile)
    void fetchActiveCommissionRules().then(setRules)
  }, [user?.id])

  const withPromo = rules.filter((r) => r.promo_title || r.promo_copy || r.promo_image)

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold">{en ? "Promotional materials" : "Materi promosi"}</h2>
        <p className="mt-1 text-sm text-gray-500">
          {en
            ? "Use copy and images prepared by admin for each product."
            : "Gunakan copy dan gambar yang disiapkan admin untuk setiap produk."}
        </p>
      </div>

      {withPromo.length === 0 ? (
        <p className="rounded-2xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">
          {en ? "No promo materials yet." : "Belum ada materi promosi."}
        </p>
      ) : (
        <div className="space-y-6">
          {withPromo.map((rule) => {
            const prod = rule.expand?.product
            const name = prod?.name_id || prod?.name_en || rule.product
            const img = promoImageUrl(rule)

            return (
              <div key={rule.id} className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
                <div className="flex flex-wrap gap-6">
                  {img ? (
                    <a href={img} download target="_blank" rel="noreferrer" className="block shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={img} alt="" className="h-40 w-40 rounded-xl object-cover" />
                      <span className="mt-2 flex items-center gap-1 text-xs text-gray-500">
                        <Download className="h-3.5 w-3.5" />
                        {en ? "Download image" : "Unduh gambar"}
                      </span>
                    </a>
                  ) : null}
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-gray-900">{name}</h3>
                    {rule.promo_title ? (
                      <p className="mt-2 text-sm font-medium text-gray-800">{rule.promo_title}</p>
                    ) : null}
                    {rule.promo_copy ? (
                      <p className="mt-2 whitespace-pre-wrap text-sm text-gray-600">{rule.promo_copy}</p>
                    ) : null}
                    <p className="mt-3 text-sm text-emerald-700">
                      {formatCommissionLabel(rule.commission_type, Number(rule.commission_value) || 0, lang)}
                    </p>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!profile?.referral_code) return
                        const url = affiliateReferralUrl(profile.referral_code, rule.product)
                        const text = [rule.promo_title, rule.promo_copy, url].filter(Boolean).join("\n\n")
                        await navigator.clipboard.writeText(text)
                        alert(en ? "Promo text copied!" : "Teks promosi disalin!")
                      }}
                      className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gray-900 px-4 py-2 text-xs font-semibold text-white"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      {en ? "Copy promo pack" : "Salin paket promosi"}
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
