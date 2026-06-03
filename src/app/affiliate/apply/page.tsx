"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useApp } from "@/context/AppContext"
import { pb } from "@/lib/pocketbase"
import AffiliateRegisterStepper, { type RegisterStep } from "@/components/affiliate/AffiliateRegisterStepper"
import AffiliateApplyTermsStep from "@/components/affiliate/AffiliateApplyTermsStep"
import AffiliateApplyForm, { type AffiliateApplyFormValues } from "@/components/affiliate/AffiliateApplyForm"
import AffiliateApplySuccessStep from "@/components/affiliate/AffiliateApplySuccessStep"
import { AFFILIATE_TERMS_ACCEPTED_KEY } from "@/lib/affiliateProgramTerms"
import { ACCOUNT_NOTIFICATIONS_CHANGED_EVENT } from "@/lib/notifications"
import { pocketBaseAuthorizationHeader } from "@/lib/pocketbase"
import { buildApplicationCreatePayload } from "@/lib/affiliateApplicationPayload"
import {
  AFFILIATE_COLLECTIONS,
  fetchAffiliateProfileByUser,
  fetchPendingApplication,
  fetchUserApplicationHistory,
  fetchActiveCommissionRules,
  fetchCurrentPayoutTerms,
  payoutCycleLabel,
  type AffiliateApplication,
} from "@/lib/affiliate"
import { hasAtLeastOneSocial } from "@/lib/affiliateSocial"
import { notifyAdminActivity } from "@/lib/adminActivity"

export default function AffiliateApplyPage() {
  const { storefrontUser: user, lang, ready, setShowLogin } = useApp()
  const en = lang === "EN"

  const [step, setStep] = useState<RegisterStep>("terms")
  const [loading, setLoading] = useState(false)
  const [accountState, setAccountState] = useState<"form" | "pending" | "approved" | "rejected">("form")
  const [b2bConflict, setB2bConflict] = useState("")
  const [commissionHighlight, setCommissionHighlight] = useState("8%")
  const [productCount, setProductCount] = useState(100)
  const [payoutLabel, setPayoutLabel] = useState("")

  const notifyAffiliateApplicationSubmitted = useCallback(async (isEn: boolean, ensureOnly = false) => {
    const auth = pocketBaseAuthorizationHeader()
    if (!auth) return
    try {
      await fetch("/api/affiliate/application-submitted", {
        method: "POST",
        headers: {
          Authorization: auth,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ en: isEn, ensureOnly }),
      })
      window.dispatchEvent(new CustomEvent(ACCOUNT_NOTIFICATIONS_CHANGED_EVENT))
    } catch {
      /* notifikasi opsional — pengajuan tetap tersimpan */
    }
  }, [])

  useEffect(() => {
    if (!ready || !user) return

    const check = async () => {
      const auth = pocketBaseAuthorizationHeader()
      if (auth) {
        const res = await fetch("/api/b2b/partner-check", { headers: { Authorization: auth } })
        if (res.ok) {
          const data = (await res.json()) as { conflict?: string }
          if (data.conflict === "b2b") {
            setB2bConflict(
              en
                ? "This account is a B2B partner. Affiliate registration is not available on the same account."
                : "Akun ini terdaftar sebagai Mitra B2B. Pendaftaran Affiliate tidak tersedia pada akun yang sama.",
            )
          }
        }
      }

      const [profile, pending, all, rules, terms] = await Promise.all([
        fetchAffiliateProfileByUser(user.id),
        fetchPendingApplication(user.id),
        fetchUserApplicationHistory(user.id),
        fetchActiveCommissionRules(),
        fetchCurrentPayoutTerms(),
      ])
      setProductCount(Math.max(rules.length, 1))
      const maxPct = rules
        .filter((r) => r.commission_type !== "fixed")
        .reduce((m, r) => Math.max(m, Number(r.commission_value) || 0), 0)
      if (maxPct > 0) setCommissionHighlight(`${maxPct}%`)
      setPayoutLabel(payoutCycleLabel(terms?.payout_cycle, en ? "EN" : "ID"))

      if (profile?.status === "active") {
        setAccountState("approved")
        setStep("done")
        return
      }
      if (pending) {
        setAccountState("pending")
        setStep("done")
        return
      }
      const last = all[0]
      if (last?.status === "rejected") {
        setAccountState("rejected")
      }
      const termsOk = sessionStorage.getItem(AFFILIATE_TERMS_ACCEPTED_KEY) === "1"
      setStep(termsOk ? "form" : "terms")
    }
    void check()
  }, [ready, user, en])

  const canApply = !b2bConflict && (accountState === "form" || accountState === "rejected")

  const formInitial = useMemo(
    (): Partial<AffiliateApplyFormValues> => ({
      fullName: user?.name || "",
      email: user?.email || "",
      bankAccountHolder: user?.name || "",
      agreeTerms: sessionStorage.getItem(AFFILIATE_TERMS_ACCEPTED_KEY) === "1",
    }),
    [user]
  )

  const submitForm = async (values: AffiliateApplyFormValues) => {
    if (!user) return
    if (!hasAtLeastOneSocial(values.social)) {
      alert(en ? "Fill at least one social channel." : "Isi minimal satu media sosial.")
      return
    }
    if (!values.bankName?.trim() || !values.bankAccountNumber?.trim() || !values.bankAccountHolder?.trim()) {
      alert(en ? "Bank account for payout is required." : "Rekening pencairan komisi wajib diisi.")
      return
    }
    setLoading(true)
    try {
      const payload = buildApplicationCreatePayload(user.id, values)
      const created = await pb
        .collection(AFFILIATE_COLLECTIONS.applications)
        .create<AffiliateApplication>(payload)
      setAccountState("pending")
      setStep("done")
      await notifyAffiliateApplicationSubmitted(en)

      void notifyAdminActivity({
        type: "affiliate_application",
        title: "Pengajuan affiliate baru",
        message: `${values.fullName.trim()} mengajukan program affiliate.`,
        link: "/admin/affiliate",
        ref_id: created.id,
      })
    } catch (err) {
      alert((err as { message?: string })?.message || "Gagal mengirim")
    } finally {
      setLoading(false)
    }
  }

  if (!ready) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-sm text-gray-500">
        {en ? "Loading..." : "Memuat..."}
      </div>
    )
  }

  if (b2bConflict) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <p className="text-sm text-red-600">{b2bConflict}</p>
        <Link href="/b2b/catalog" className="mt-6 inline-block text-sm font-semibold text-gray-900 underline">
          {en ? "Go to B2B portal" : "Ke portal Mitra B2B"}
        </Link>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <header className="mb-8 flex items-center justify-between">
          <Link href="/" className="text-sm font-medium text-gray-500 hover:text-gray-900">
            ← {en ? "Back to store" : "Kembali ke Toko"}
          </Link>
        </header>
        <h1 className="text-3xl font-bold">{en ? "Affiliate registration" : "Pendaftaran Affiliate"}</h1>
        <p className="mt-4 text-sm text-gray-600">
          {en
            ? "Sign in or register to apply for the affiliate program."
            : "Masuk atau daftar akun untuk mengajukan program affiliate."}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setShowLogin(true)}
            className="rounded-xl bg-gray-900 px-5 py-3 text-sm font-semibold text-white"
          >
            {en ? "Sign in" : "Masuk"}
          </button>
          <Link
            href="/register"
            className="rounded-xl border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-800"
          >
            {en ? "Register" : "Daftar akun"}
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b border-gray-100 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" className="text-sm font-medium text-gray-500 hover:text-gray-900">
            ← {en ? "Back to store" : "Kembali ke Toko"}
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
        <AffiliateRegisterStepper step={step} en={en} />

        {accountState === "approved" ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-8 text-center">
            <p className="font-semibold text-emerald-800">
              {en ? "You are an active affiliate." : "Akun affiliate Anda sudah aktif."}
            </p>
            <Link
              href="/affiliate"
              className="mt-4 inline-block rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white"
            >
              {en ? "Open portal" : "Buka portal affiliate"}
            </Link>
          </div>
        ) : null}

        {canApply && step === "terms" ? (
          <AffiliateApplyTermsStep
            en={en}
            commissionHighlight={commissionHighlight}
            productCount={productCount}
            payoutLabel={payoutLabel}
            onContinue={() => setStep("form")}
          />
        ) : null}

        {canApply && step === "form" ? (
          <AffiliateApplyForm
            en={en}
            initial={formInitial}
            loading={loading}
            onBack={() => setStep("terms")}
            onSubmit={submitForm}
          />
        ) : null}

        {step === "done" && accountState === "pending" ? (
          <AffiliateApplySuccessStep en={en} email={user.email} />
        ) : null}

        {accountState === "rejected" && step !== "form" && step !== "terms" ? (
          <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
            {en
              ? "Your last application was not approved. You can apply again."
              : "Pengajuan terakhir belum disetujui. Anda dapat mengajukan ulang."}
            <button
              type="button"
              onClick={() => setStep("terms")}
              className="mt-3 block font-semibold underline"
            >
              {en ? "Apply again" : "Ajukan ulang"}
            </button>
          </div>
        ) : null}
      </main>
    </div>
  )
}
