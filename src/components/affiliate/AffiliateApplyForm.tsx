"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { Banknote, Send, Share2 } from "lucide-react"
import { AFFILIATE_CONTENT_NICHES } from "@/lib/affiliateNiches"
import {
  AFFILIATE_SOCIAL_FIELDS,
  hasAtLeastOneSocial,
  type AffiliateSocialValues,
} from "@/lib/affiliateSocial"

export type AffiliateApplyFormValues = {
  fullName: string
  email: string
  phone: string
  city: string
  social: AffiliateSocialValues
  followerCount: string
  contentNiche: string
  reason: string
  bankName: string
  bankAccountNumber: string
  bankAccountHolder: string
  agreeTerms: boolean
}

type Props = {
  en?: boolean
  initial?: Partial<AffiliateApplyFormValues>
  emailReadOnly?: boolean
  showUserSelect?: boolean
  users?: { id: string; name?: string; email?: string }[]
  selectedUserId?: string
  onUserChange?: (id: string) => void
  loading?: boolean
  submitLabel?: string
  onBack?: () => void
  onSubmit: (values: AffiliateApplyFormValues) => void | Promise<void>
}

const REASON_MAX = 500

const inputClass =
  "mt-1 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 outline-none transition focus:border-gray-400 focus:ring-2 focus:ring-gray-100"

export default function AffiliateApplyForm({
  en = false,
  initial,
  emailReadOnly = true,
  showUserSelect = false,
  users = [],
  selectedUserId = "",
  onUserChange,
  loading = false,
  submitLabel,
  onBack,
  onSubmit,
}: Props) {
  const [fullName, setFullName] = useState(initial?.fullName || "")
  const [email, setEmail] = useState(initial?.email || "")
  const [phone, setPhone] = useState(initial?.phone || "")
  const [city, setCity] = useState(initial?.city || "")
  const [social, setSocial] = useState<AffiliateSocialValues>(initial?.social || {})
  const [followerCount, setFollowerCount] = useState(initial?.followerCount || "")
  const [contentNiche, setContentNiche] = useState(initial?.contentNiche || "")
  const [reason, setReason] = useState(initial?.reason || "")
  const [bankName, setBankName] = useState(initial?.bankName || "")
  const [bankAccountNumber, setBankAccountNumber] = useState(initial?.bankAccountNumber || "")
  const [bankAccountHolder, setBankAccountHolder] = useState(initial?.bankAccountHolder || "")
  const [agreeTerms, setAgreeTerms] = useState(initial?.agreeTerms ?? false)

  const reasonLen = reason.length

  const primarySocial = useMemo(
    () => AFFILIATE_SOCIAL_FIELDS.filter((f) =>
      ["social_instagram", "social_tiktok", "social_youtube"].includes(f.key)
    ),
    []
  )

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSubmit({
      fullName,
      email,
      phone,
      city,
      social,
      followerCount,
      contentNiche,
      reason,
      bankName,
      bankAccountNumber,
      bankAccountHolder,
      agreeTerms,
    })
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm sm:p-8"
    >
      <h1 className="text-2xl font-bold text-gray-900">
        {en ? "Affiliate registration form" : "Formulir Pendaftaran Affiliate"}
      </h1>

      {showUserSelect ? (
        <div className="mt-6">
          <label className="text-xs font-semibold text-gray-600">
            {en ? "Storefront user" : "Akun pengguna"} *
          </label>
          <select
            required
            value={selectedUserId}
            onChange={(e) => onUserChange?.(e.target.value)}
            className={inputClass}
          >
            <option value="">{en ? "Select user…" : "Pilih pengguna…"}</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name || u.email || u.id}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <section className="mt-8">
        <h2 className="text-sm font-bold text-gray-900">
          {en ? "Personal data" : "Data Pribadi"}
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="text-xs font-semibold text-gray-600">
              {en ? "Full name" : "Nama Lengkap"} *
            </label>
            <input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-600">Email *</label>
            <input
              required
              type="email"
              readOnly={emailReadOnly}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={`${inputClass} ${emailReadOnly ? "bg-gray-50 text-gray-600" : ""}`}
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-600">
              {en ? "WhatsApp no." : "No. WhatsApp"} *
            </label>
            <input
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="08xxxxxxxxxx"
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-semibold text-gray-600">
              {en ? "City" : "Kota Domisili"} *
            </label>
            <input
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>
      </section>

      <section className="mt-8">
        <div className="flex items-center gap-2 text-sm font-bold text-gray-900">
          <Banknote className="h-4 w-4" />
          {en ? "Payout bank account" : "Rekening pencairan komisi"}
        </div>
        <p className="mt-1 text-xs text-gray-500">
          {en
            ? "Commission will be transferred to this account after approval and payout schedule."
            : "Komisi akan ditransfer ke rekening ini setelah disetujui dan jadwal pencairan."}
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="text-xs font-semibold text-gray-600">
              {en ? "Bank name" : "Nama bank"} *
            </label>
            <input
              required
              list="affiliate-bank-list"
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              placeholder={en ? "e.g. BCA" : "contoh: BCA"}
              className={inputClass}
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-600">
              {en ? "Account number" : "Nomor rekening"} *
            </label>
            <input
              required
              inputMode="numeric"
              value={bankAccountNumber}
              onChange={(e) => setBankAccountNumber(e.target.value.replace(/\D/g, ""))}
              placeholder={en ? "Account number" : "Nomor rekening"}
              className={`${inputClass} font-mono`}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-semibold text-gray-600">
              {en ? "Account holder name" : "Nama pemilik rekening"} *
            </label>
            <input
              required
              value={bankAccountHolder}
              onChange={(e) => setBankAccountHolder(e.target.value)}
              placeholder={en ? "As on bank book" : "Sesuai buku tabungan"}
              className={inputClass}
            />
          </div>
        </div>
        <datalist id="affiliate-bank-list">
          <option value="BCA" />
          <option value="BNI" />
          <option value="BRI" />
          <option value="Mandiri" />
          <option value="BSI" />
          <option value="CIMB Niaga" />
          <option value="Permata" />
          <option value="Danamon" />
          <option value="OCBC NISP" />
          <option value="SeaBank" />
          <option value="Jago" />
          <option value="DANA" />
          <option value="GoPay" />
          <option value="OVO" />
          <option value="ShopeePay" />
        </datalist>
      </section>

      <section className="mt-8">
        <div className="flex items-center gap-2 text-sm font-bold text-gray-900">
          <Share2 className="h-4 w-4" />
          {en ? "Social media (at least 1)" : "Media Sosial (isi minimal 1)"}
        </div>
        <div className="mt-4 space-y-3">
          {primarySocial.map((field) => (
            <SocialRow
              key={field.key}
              platform={field.platform}
              placeholder={field.placeholder}
              value={social[field.key] || ""}
              onChange={(v) => setSocial((s) => ({ ...s, [field.key]: v }))}
            />
          ))}
        </div>
      </section>

      <section className="mt-8 grid gap-4 sm:grid-cols-2">
        <div>
          <label className="text-xs font-semibold text-gray-600">
            {en ? "Largest follower count" : "Total Followers Terbesar"} *
          </label>
          <input
            required
            inputMode="numeric"
            value={followerCount}
            onChange={(e) => setFollowerCount(e.target.value.replace(/\D/g, ""))}
            placeholder={en ? "e.g. 25000" : "contoh: 25000"}
            className={inputClass}
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-gray-600">
            {en ? "Content niche" : "Niche / Kategori Konten"} *
          </label>
          <select
            required
            value={contentNiche}
            onChange={(e) => setContentNiche(e.target.value)}
            className={inputClass}
          >
            <option value="">{en ? "Select category…" : "Pilih kategori…"}</option>
            {AFFILIATE_CONTENT_NICHES.map((n) => (
              <option key={n.value} value={n.value}>
                {en ? n.labelEn : n.labelId}
              </option>
            ))}
          </select>
        </div>
      </section>

      <section className="mt-6">
        <label className="text-xs font-semibold text-gray-600">
          {en ? "Why join as affiliate?" : "Mengapa ingin bergabung sebagai Affiliate?"} *{" "}
          <span className="font-normal text-gray-400">
            ({reasonLen}/{REASON_MAX})
          </span>
        </label>
        <textarea
          required
          rows={5}
          maxLength={REASON_MAX}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder={
            en
              ? "Tell us about your content, audience, and why you want to promote Serbadigital…"
              : "Ceritakan tentang konten Anda, audiens Anda, dan mengapa Anda tertarik mempromosikan produk Serbadigital…"
          }
          className={inputClass}
        />
      </section>

      <label className="mt-6 flex cursor-pointer items-start gap-3 text-sm text-gray-600">
        <input
          type="checkbox"
          checked={agreeTerms}
          onChange={(e) => setAgreeTerms(e.target.checked)}
          className="mt-1 h-4 w-4 rounded border-gray-300"
        />
        <span>
          {en ? "I have read and agree to the " : "Saya telah membaca, memahami, dan menyetujui seluruh "}
          <Link href="/affiliate/apply" className="font-semibold text-gray-900 underline">
            {en ? "Affiliate Program Terms" : "Syarat & Ketentuan Program Affiliate Serbadigital"}
          </Link>
          .
        </span>
      </label>

      <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="rounded-xl border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            ← {en ? "Back" : "Kembali"}
          </button>
        ) : (
          <span />
        )}
        <button
          type="submit"
          disabled={loading || !agreeTerms || !hasAtLeastOneSocial(social)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-gray-900 px-6 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 sm:min-w-[240px]"
        >
          <Send className="h-4 w-4" />
          {loading
            ? en
              ? "Sending…"
              : "Mengirim…"
            : submitLabel || (en ? "Submit to admin" : "Kirim Pendaftaran ke Admin")}
        </button>
      </div>
    </form>
  )
}

function SocialRow({
  platform,
  placeholder,
  value,
  onChange,
}: {
  platform: string
  placeholder: string
  value: string
  onChange: (v: string) => void
}) {
  const Icon = Share2
  const label =
    platform === "instagram" ? "Instagram" : platform === "tiktok" ? "TikTok" : "YouTube"

  return (
    <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white px-3 py-2">
      <Icon className="h-5 w-5 shrink-0 text-gray-400" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={`${label} — ${placeholder}`}
        className="min-w-0 flex-1 border-0 bg-transparent py-2 text-sm outline-none"
      />
    </div>
  )
}
