"use client"

import type { AffiliateApplication } from "@/lib/affiliate"
import SocialLinksDisplay from "@/components/affiliate/SocialLinksDisplay"

const statusStyle: Record<string, string> = {
  pending: "border-amber-200 bg-amber-50 text-amber-900",
  approved: "border-emerald-200 bg-emerald-50 text-emerald-900",
  rejected: "border-red-200 bg-red-50 text-red-900",
}

const statusText: Record<string, [string, string]> = {
  pending: ["Pending review", "Menunggu review"],
  approved: ["Approved", "Disetujui"],
  rejected: ["Rejected", "Ditolak"],
}

type Props = {
  items: AffiliateApplication[]
  en?: boolean
}

export default function ApplicationHistoryCards({ items, en = false }: Props) {
  if (!items.length) {
    return (
      <p className="rounded-2xl border border-gray-200 bg-white p-6 text-center text-sm text-gray-500">
        {en ? "No application history yet." : "Belum ada riwayat pengajuan."}
      </p>
    )
  }

  return (
    <div className="space-y-4">
      {items.map((app) => {
        const st = app.status || "pending"
        return (
          <article key={app.id} className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs text-gray-400">
                  {app.created
                    ? new Date(app.created).toLocaleString("id-ID", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })
                    : "—"}
                </p>
                <p className="mt-1 font-semibold text-gray-900">{app.full_name || "—"}</p>
                <p className="text-sm text-gray-500">
                  {app.phone} {app.city ? `· ${app.city}` : ""}
                </p>
              </div>
              <span
                className={`rounded-full border px-3 py-1 text-xs font-semibold ${statusStyle[st] || statusStyle.pending}`}
              >
                {en ? statusText[st]?.[0] || st : statusText[st]?.[1] || st}
              </span>
            </div>

            {app.reason ? (
              <p className="mt-3 text-sm text-gray-600">{app.reason}</p>
            ) : null}

            <div className="mt-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                {en ? "Social channels" : "Channel sosial"}
              </p>
              <SocialLinksDisplay app={app} />
            </div>

            {st === "rejected" && app.admin_note ? (
              <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
                <span className="font-semibold">{en ? "Admin note: " : "Catatan admin: "}</span>
                {app.admin_note}
              </p>
            ) : null}

            {app.reviewed_at ? (
              <p className="mt-2 text-xs text-gray-400">
                {en ? "Reviewed: " : "Ditinjau: "}
                {new Date(app.reviewed_at).toLocaleString("id-ID")}
              </p>
            ) : null}
          </article>
        )
      })}
    </div>
  )
}
