"use client"

import { useMemo, useState } from "react"
import { Eye, Search, Users } from "lucide-react"
import { pb } from "@/lib/pocketbase"
import {
  AFFILIATE_COLLECTIONS,
  type AffiliateApplication,
  type AffiliateApplicationStatus,
  type AffiliatePayoutTerms,
  type AffiliateProfile,
} from "@/lib/affiliate"
import { approveAffiliateApplication } from "@/lib/affiliateApprove"
import { nicheLabel } from "@/lib/affiliateNiches"
import { resolveAffiliateApplicationDisplay } from "@/lib/affiliateApplicationDisplay"
import { formatPayoutBankLine, resolveAffiliatePayoutBank } from "@/lib/affiliatePayoutBank"
import { socialLinksFromApplication } from "@/lib/affiliateSocial"
import { createUserNotification } from "@/lib/notifications"
import CreateAffiliateApplicationModal from "@/components/admin/CreateAffiliateApplicationModal"
import AffiliateApplicationDetailModal from "@/components/admin/AffiliateApplicationDetailModal"

type Filter = "all" | AffiliateApplicationStatus

type Props = {
  applications: AffiliateApplication[]
  profiles: AffiliateProfile[]
  terms: AffiliatePayoutTerms | null
  saving: boolean
  onReload: () => Promise<void>
  setSaving: (v: boolean) => void
}

const statusBadge: Record<AffiliateApplicationStatus, string> = {
  pending: "bg-amber-100 text-amber-800",
  approved: "bg-emerald-100 text-emerald-800",
  rejected: "bg-red-100 text-red-800",
}

const statusLabel: Record<AffiliateApplicationStatus, string> = {
  pending: "Menunggu",
  approved: "Aktif",
  rejected: "Ditolak",
}

const avatarColors = [
  "bg-violet-100 text-violet-700",
  "bg-sky-100 text-sky-700",
  "bg-rose-100 text-rose-700",
  "bg-amber-100 text-amber-700",
  "bg-teal-100 text-teal-700",
]

function getPbError(err: unknown) {
  const e = err as { message?: string }
  return e?.message || "Error"
}

function avatarInitial(name?: string, email?: string) {
  const src = (name || email || "?").trim()
  return src.charAt(0).toUpperCase()
}

function formatShortDate(iso?: string) {
  if (!iso) return "—"
  return new Date(iso).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}

function platformCount(app: AffiliateApplication) {
  return socialLinksFromApplication(app).length
}

export default function AffiliateManagementPanel({
  applications,
  profiles,
  terms,
  saving,
  onReload,
  setSaving,
}: Props) {
  const [filter, setFilter] = useState<Filter>("all")
  const [search, setSearch] = useState("")
  const [showCreate, setShowCreate] = useState(false)
  const [detailApp, setDetailApp] = useState<AffiliateApplication | null>(null)

  const profileByUser = useMemo(() => {
    const m = new Map<string, AffiliateProfile>()
    for (const p of profiles) {
      if (p.user) m.set(p.user, p)
    }
    return m
  }, [profiles])

  const counts = useMemo(
    () => ({
      pending: applications.filter((a) => (a.status || "pending") === "pending").length,
      approved: applications.filter((a) => a.status === "approved").length,
      rejected: applications.filter((a) => a.status === "rejected").length,
    }),
    [applications]
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return applications.filter((app) => {
      const st = (app.status || "pending") as AffiliateApplicationStatus
      if (filter !== "all" && st !== filter) return false
      if (!q) return true
      const email = app.expand?.user?.email?.toLowerCase() || ""
      const name = (app.full_name || app.expand?.user?.name || "").toLowerCase()
      const niche = nicheLabel(app.content_niche).toLowerCase()
      const phone = (app.phone || "").toLowerCase()
      const profile = app.user ? profileByUser.get(app.user) : null
      const bank = resolveAffiliatePayoutBank(app, profile)
      const bankName = bank.bankName.toLowerCase()
      const account = bank.accountNumber.toLowerCase()
      const holder = bank.accountHolder.toLowerCase()
      return (
        name.includes(q) ||
        email.includes(q) ||
        niche.includes(q) ||
        phone.includes(q) ||
        bankName.includes(q) ||
        account.includes(q) ||
        holder.includes(q)
      )
    })
  }, [applications, filter, search, profileByUser])

  const detailProfile = detailApp?.user ? profileByUser.get(detailApp.user) : null

  const openApplicationDetail = async (app: AffiliateApplication) => {
    try {
      const full = await pb
        .collection(AFFILIATE_COLLECTIONS.applications)
        .getOne<AffiliateApplication>(app.id, { expand: "user" })
      setDetailApp(full)
    } catch {
      setDetailApp(app)
    }
  }

  const handleApprove = async (app: AffiliateApplication) => {
    if (!app.user) return
    setSaving(true)
    try {
      await approveAffiliateApplication(pb, app, terms)
      setDetailApp(null)
      await onReload()
    } catch (err) {
      alert(getPbError(err))
    } finally {
      setSaving(false)
    }
  }

  const handleReject = async (app: AffiliateApplication) => {
    const note = window.prompt("Alasan penolakan (opsional):") || ""
    setSaving(true)
    try {
      await pb.collection(AFFILIATE_COLLECTIONS.applications).update(app.id, {
        status: "rejected",
        admin_note: note,
        reviewed_at: new Date().toISOString(),
      })

      if (app.user) {
        await createUserNotification({
          user_id: app.user,
          title: "Pengajuan affiliate belum disetujui",
          message: note
            ? `Pengajuan Anda ditolak. Catatan admin: ${note}`
            : "Pengajuan affiliate Anda belum disetujui. Anda dapat mengajukan ulang.",
          type: "affiliate",
          link: "/affiliate/apply",
        })
      }

      setDetailApp(null)
      await onReload()
    } catch (err) {
      alert(getPbError(err))
    } finally {
      setSaving(false)
    }
  }

  const filterButtons: { id: Filter; label: string }[] = [
    { id: "all", label: "Semua" },
    { id: "pending", label: "Menunggu" },
    { id: "approved", label: "Aktif" },
    { id: "rejected", label: "Ditolak" },
  ]

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Menunggu</p>
          <p className="mt-1 text-3xl font-bold text-amber-600">{counts.pending}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Aktif</p>
          <p className="mt-1 text-3xl font-bold text-emerald-600">{counts.approved}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Ditolak</p>
          <p className="mt-1 text-3xl font-bold text-red-600">{counts.rejected}</p>
        </div>
      </div>

      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, email, bank, atau nomor rekening..."
            className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none ring-slate-900/10 focus:border-slate-300 focus:ring-2"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {filterButtons.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`rounded-xl px-4 py-2 text-sm font-medium transition ${
                filter === f.id
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          {filtered.length} affiliate · kelola pengajuan dan affiliate aktif dalam satu tempat.
        </p>
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
        >
          + Buat pengajuan manual
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50 py-16 text-center">
          <Users className="mb-3 h-10 w-10 text-slate-300" />
          <p className="font-medium text-slate-600">Tidak ada affiliate</p>
          <p className="mt-1 text-sm text-slate-400">Coba ubah filter atau kata kunci pencarian.</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((app, idx) => {
            const st = (app.status || "pending") as AffiliateApplicationStatus
            const profile = app.user ? profileByUser.get(app.user) : null
            const display = resolveAffiliateApplicationDisplay(app, profile)
            const email = display.email
            const name = display.formName
            const platforms = platformCount(app)
            const followers = app.follower_count
              ? `${Number(app.follower_count).toLocaleString("id-ID")} followers`
              : null
            const color = avatarColors[idx % avatarColors.length]
            const bankLine = formatPayoutBankLine(resolveAffiliatePayoutBank(app, profile))

            return (
              <article
                key={app.id}
                className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 gap-3">
                    <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-lg font-bold ${color}`}>
                      {avatarInitial(app.full_name, email)}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">{name}</p>
                      <p className="truncate text-xs text-slate-500">
                        Akun: {display.accountName}
                      </p>
                      <p className="truncate text-sm text-slate-500">{email}</p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${statusBadge[st]}`}
                  >
                    {statusLabel[st]}
                  </span>
                </div>

                <ul className="mt-4 space-y-1.5 text-sm text-slate-600">
                  <li>
                    <span className="text-slate-400">Niche: </span>
                    {nicheLabel(app.content_niche)}
                  </li>
                  {followers ? (
                    <li>
                      <span className="text-slate-400">Followers: </span>
                      {followers}
                    </li>
                  ) : null}
                  {platforms > 0 ? (
                    <li>
                      <span className="text-slate-400">Platform: </span>
                      {platforms} akun
                    </li>
                  ) : null}
                  {bankLine ? (
                    <li>
                      <span className="text-slate-400">Rekening: </span>
                      <span className="font-mono text-slate-800">{bankLine}</span>
                    </li>
                  ) : null}
                </ul>

                {st === "approved" && profile?.referral_code ? (
                  <div className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-center">
                    <p className="text-[10px] uppercase text-emerald-700">Kode referral</p>
                    <p className="font-mono text-sm font-bold text-emerald-900">{profile.referral_code}</p>
                  </div>
                ) : null}

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
                  <p className="text-xs text-slate-400">{formatShortDate(app.created)}</p>
                  <button
                    type="button"
                    onClick={() => void openApplicationDetail(app)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
                  >
                    <Eye className="h-4 w-4" />
                    {st === "pending" ? "Review" : "Detail"}
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}

      <AffiliateApplicationDetailModal
        open={!!detailApp}
        application={detailApp}
        profile={detailProfile}
        saving={saving}
        onClose={() => setDetailApp(null)}
        onApprove={detailApp?.status === "pending" ? () => void handleApprove(detailApp) : undefined}
        onReject={detailApp?.status === "pending" ? () => void handleReject(detailApp) : undefined}
      />

      <CreateAffiliateApplicationModal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        onCreated={async () => {
          setShowCreate(false)
          await onReload()
        }}
      />
    </div>
  )
}
