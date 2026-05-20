"use client"

import { useEffect } from "react"
import { Banknote, ExternalLink, Mail, Phone, X } from "lucide-react"
import type { AffiliateApplication, AffiliateApplicationStatus, AffiliateProfile } from "@/lib/affiliate"
import { resolveAffiliateApplicationDisplay } from "@/lib/affiliateApplicationDisplay"
import { nicheLabel } from "@/lib/affiliateNiches"
import { socialLinksFromApplication, AFFILIATE_SOCIAL_FIELDS } from "@/lib/affiliateSocial"

const statusUi: Record<
  AffiliateApplicationStatus,
  { label: string; className: string }
> = {
  pending: { label: "Menunggu", className: "bg-amber-100 text-amber-800" },
  approved: { label: "Aktif", className: "bg-emerald-100 text-emerald-800" },
  rejected: { label: "Ditolak", className: "bg-red-100 text-red-800" },
}

const platformIcon: Record<string, string> = {
  instagram: "IG",
  tiktok: "TT",
  youtube: "YT",
  facebook: "FB",
  whatsapp: "WA",
  telegram: "TG",
  website: "WEB",
}

type Props = {
  open: boolean
  application: AffiliateApplication | null
  profile?: AffiliateProfile | null
  saving?: boolean
  onClose: () => void
  onApprove?: () => void
  onReject?: () => void
}

function formatDate(iso?: string) {
  if (!iso) return "—"
  return new Date(iso).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  })
}

function avatarInitial(name?: string, email?: string) {
  const src = (name || email || "?").trim()
  return src.charAt(0).toUpperCase()
}

export default function AffiliateApplicationDetailModal({
  open,
  application,
  profile,
  saving,
  onClose,
  onApprove,
  onReject,
}: Props) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, onClose])

  if (!open || !application) return null

  const st = (application.status || "pending") as AffiliateApplicationStatus
  const ui = statusUi[st]
  const d = resolveAffiliateApplicationDisplay(application, profile)
  const namesDiffer =
    d.formName !== "—" &&
    d.accountName !== "—" &&
    d.formName.toLowerCase() !== d.accountName.toLowerCase()

  const links = socialLinksFromApplication(application)
  const platformCount = links.length

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/45 p-4"
      onClick={onClose}
    >
      <div
        className="my-4 w-full max-w-lg rounded-2xl bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-slate-100 px-6 py-4">
          <div className="min-w-0">
            <p className="text-xs text-slate-400">Detail Pendaftaran Affiliate</p>
            <p className="mt-0.5 truncate text-base font-bold text-slate-900">
              Akun: {d.accountName}
            </p>
            <p className="mt-0.5 font-mono text-[10px] text-slate-400" title={application.id}>
              ID: {application.id.slice(0, 12)}…
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
            aria-label="Tutup"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[70vh] overflow-y-auto px-6 py-5">
          <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${ui.className}`}>
            {ui.label}
          </span>

          <div className="mt-4 flex gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-violet-100 text-xl font-bold text-violet-700">
              {avatarInitial(d.displayTitle, d.email)}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                Nama pada formulir
              </p>
              <p className="text-lg font-bold text-slate-900">{d.formName}</p>
              {namesDiffer ? (
                <p className="mt-1 text-sm text-slate-500">
                  Nama akun toko: <span className="font-medium text-slate-700">{d.accountName}</span>
                </p>
              ) : null}
              <p className="mt-2 flex items-center gap-1.5 text-sm text-slate-600">
                <Mail className="h-3.5 w-3.5 shrink-0" />
                {d.email}
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 text-sm text-slate-600">
                <Phone className="h-3.5 w-3.5 shrink-0" />
                {d.phone}
              </p>
              {d.city ? <p className="mt-0.5 text-sm text-slate-500">Kota: {d.city}</p> : null}
            </div>
          </div>

          <section className="mt-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Rekening pencairan komisi
            </p>
            {d.hasPayoutBank ? (
              <div className="mt-2 space-y-2 rounded-xl border border-sky-100 bg-sky-50 px-4 py-3 text-sm">
                <div className="flex items-start gap-2">
                  <Banknote className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" />
                  <div>
                    <p className="text-xs text-sky-800">Bank</p>
                    <p className="font-semibold text-slate-900">{d.payoutBank.bankName}</p>
                  </div>
                </div>
                <div>
                  <p className="text-xs text-sky-800">Nomor rekening</p>
                  <p className="font-mono text-base font-bold tracking-wide text-slate-800">
                    {d.payoutBank.accountNumber}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-sky-800">Atas nama</p>
                  <p className="font-medium text-slate-800">{d.payoutBank.accountHolder}</p>
                </div>
              </div>
            ) : (
              <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">
                Data bank belum tersimpan. Tambahkan field{" "}
                <code className="text-xs">bank_name</code>, <code className="text-xs">bank_account_number</code>,{" "}
                <code className="text-xs">bank_account_holder</code> di koleksi{" "}
                <code className="text-xs">affiliate_applications</code>, lalu minta affiliate mengajukan ulang.
              </p>
            )}
          </section>

          <section className="mt-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Niche / Kategori</p>
            <p className="mt-1 font-semibold text-slate-900">{nicheLabel(application.content_niche)}</p>
          </section>

          <section className="mt-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Platform media sosial
            </p>
            {links.length === 0 ? (
              <p className="mt-2 text-sm text-slate-400">Tidak ada akun sosial media.</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {AFFILIATE_SOCIAL_FIELDS.map((field) => {
                  const raw = String(application[field.key] || "").trim()
                  if (!raw) return null
                  const link = links.find((l) => l.platform === field.platform)
                  return (
                    <li
                      key={field.key}
                      className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5"
                    >
                      <div className="flex items-center gap-3">
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-[10px] font-bold text-slate-600 shadow-sm">
                          {platformIcon[field.platform] || "—"}
                        </span>
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{field.labelId}</p>
                          <p className="text-xs text-slate-500">{raw}</p>
                        </div>
                      </div>
                      {link ? (
                        <a
                          href={link.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-slate-400 hover:text-slate-700"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      ) : null}
                    </li>
                  )
                })}
              </ul>
            )}
            {application.follower_count ? (
              <p className="mt-2 text-sm text-slate-600">
                Total estimasi:{" "}
                <strong>{Number(application.follower_count).toLocaleString("id-ID")} followers</strong>
                {platformCount > 0 ? ` · ${platformCount} platform` : ""}
              </p>
            ) : platformCount > 0 ? (
              <p className="mt-2 text-sm text-slate-600">{platformCount} platform terdaftar</p>
            ) : null}
          </section>

          {application.reason ? (
            <section className="mt-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Alasan bergabung</p>
              <p className="mt-2 rounded-xl bg-slate-50 px-3 py-2.5 text-sm leading-relaxed text-slate-700">
                {application.reason}
              </p>
            </section>
          ) : null}

          {st === "rejected" && application.admin_note ? (
            <section className="mt-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-red-500">Catatan admin</p>
              <p className="mt-2 rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-800">
                {application.admin_note}
              </p>
            </section>
          ) : null}

          {profile && st === "approved" ? (
            <section className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
              <div className="rounded-xl border border-emerald-100 bg-emerald-50 px-3 py-2.5 text-center">
                <p className="text-[10px] uppercase text-emerald-700">Kode referral</p>
                <p className="mt-0.5 font-mono text-sm font-bold text-emerald-900">
                  {profile.referral_code || "—"}
                </p>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 text-center">
                <p className="text-[10px] uppercase text-slate-500">Syarat pencairan</p>
                <p className="mt-0.5 text-sm font-bold text-slate-900">
                  {profile.payout_terms_status === "accepted" ? "Disetujui" : "Menunggu"}
                </p>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 text-center">
                <p className="text-[10px] uppercase text-slate-500">Profil</p>
                <p className="mt-0.5 text-sm font-bold text-slate-900">{profile.status || "—"}</p>
              </div>
            </section>
          ) : null}

          <p className="mt-5 text-xs text-slate-400">Mendaftar: {formatDate(application.created)}</p>
        </div>

        <div className="flex flex-wrap gap-2 border-t border-slate-100 px-6 py-4">
          {st === "pending" && onApprove && onReject ? (
            <>
              <button
                type="button"
                disabled={saving}
                onClick={onApprove}
                className="flex-1 rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                Setujui
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={onReject}
                className="flex-1 rounded-xl border border-red-200 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
              >
                Tolak
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Tutup
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
