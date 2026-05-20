"use client"

import { useMemo, useState } from "react"
import { pb } from "@/lib/pocketbase"
import {
  AFFILIATE_COLLECTIONS,
  type AffiliateApplication,
  type AffiliateApplicationStatus,
  type AffiliatePayoutTerms,
} from "@/lib/affiliate"
import { approveAffiliateApplication } from "@/lib/affiliateApprove"
import { nicheLabel } from "@/lib/affiliateNiches"
import SocialLinksDisplay from "@/components/affiliate/SocialLinksDisplay"
import { createUserNotification } from "@/lib/notifications"
import CreateAffiliateApplicationModal from "@/components/admin/CreateAffiliateApplicationModal"

type Filter = "all" | AffiliateApplicationStatus

type Props = {
  applications: AffiliateApplication[]
  terms: AffiliatePayoutTerms | null
  saving: boolean
  onReload: () => Promise<void>
  setSaving: (v: boolean) => void
}

const statusStyle: Record<string, string> = {
  pending: "border-amber-200 bg-amber-50 text-amber-800",
  approved: "border-emerald-200 bg-emerald-50 text-emerald-800",
  rejected: "border-red-200 bg-red-50 text-red-800",
}

function getPbError(err: unknown) {
  const e = err as { message?: string }
  return e?.message || "Error"
}

export default function AffiliateApplicationsPanel({
  applications,
  terms,
  saving,
  onReload,
  setSaving,
}: Props) {
  const [filter, setFilter] = useState<Filter>("pending")
  const [showCreate, setShowCreate] = useState(false)

  const filtered = useMemo(() => {
    if (filter === "all") return applications
    return applications.filter((a) => (a.status || "pending") === filter)
  }, [applications, filter])

  const counts = useMemo(
    () => ({
      pending: applications.filter((a) => a.status === "pending").length,
      approved: applications.filter((a) => a.status === "approved").length,
      rejected: applications.filter((a) => a.status === "rejected").length,
      all: applications.length,
    }),
    [applications]
  )

  const handleApprove = async (app: AffiliateApplication) => {
    if (!app.user) return
    setSaving(true)
    try {
      await approveAffiliateApplication(pb, app, terms)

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
          type: "info",
          link: "/affiliate/apply",
        })
      }

      await onReload()
    } catch (err) {
      alert(getPbError(err))
    } finally {
      setSaving(false)
    }
  }

  const tabs: { id: Filter; label: string }[] = [
    { id: "pending", label: `Menunggu (${counts.pending})` },
    { id: "approved", label: `Disetujui (${counts.approved})` },
    { id: "rejected", label: `Ditolak (${counts.rejected})` },
    { id: "all", label: `Semua (${counts.all})` },
  ]

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          Kelola pengajuan affiliate atau buat entri manual untuk pengguna yang sudah terdaftar.
        </p>
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
        >
          + Buat pengajuan manual
        </button>
      </div>

      <CreateAffiliateApplicationModal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        onCreated={onReload}
      />

      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilter(t.id)}
            className={`rounded-xl px-4 py-2 text-sm font-medium ${
              filter === t.id ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <p className="text-sm text-slate-500">Tidak ada pengajuan di filter ini.</p>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {filtered.map((app) => {
            const st = (app.status || "pending") as AffiliateApplicationStatus
            const userLabel = app.expand?.user?.name || app.expand?.user?.email || app.user
            return (
              <article
                key={app.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-slate-400">
                      {app.created
                        ? new Date(app.created).toLocaleString("id-ID", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })
                        : "—"}
                    </p>
                    <h3 className="mt-1 text-lg font-semibold text-slate-900">
                      {app.full_name || "—"}
                    </h3>
                    <p className="text-sm text-slate-500">{userLabel}</p>
                    <p className="text-sm text-slate-600">
                      {app.phone}
                      {app.city ? ` · ${app.city}` : ""}
                      {app.follower_count
                        ? ` · ${Number(app.follower_count).toLocaleString("id-ID")} followers`
                        : ""}
                      {app.content_niche ? ` · ${nicheLabel(app.content_niche)}` : ""}
                    </p>
                  </div>
                  <span
                    className={`rounded-full border px-3 py-1 text-xs font-semibold capitalize ${statusStyle[st]}`}
                  >
                    {st}
                  </span>
                </div>

                {app.reason ? (
                  <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">
                    {app.reason}
                  </p>
                ) : null}

                <div className="mt-4">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                    Media sosial (klik untuk buka)
                  </p>
                  <SocialLinksDisplay app={app} />
                </div>

                {st === "rejected" && app.admin_note ? (
                  <p className="mt-3 text-sm text-red-700">
                    <span className="font-semibold">Catatan: </span>
                    {app.admin_note}
                  </p>
                ) : null}

                {st === "pending" ? (
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleApprove(app)}
                      className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                    >
                      Setujui
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleReject(app)}
                      className="rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 disabled:opacity-50"
                    >
                      Tolak
                    </button>
                  </div>
                ) : null}
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
