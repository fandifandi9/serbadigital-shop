"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { useApp } from "@/context/AppContext"
import { pb } from "@/lib/pocketbase"
import type { AccountNotification } from "@/lib/notifications"
import {
  ACCOUNT_NOTIFICATIONS_CHANGED_EVENT,
  countUnreadNotificationsForDisplay,
  dedupeNotificationsForDisplay,
  isAffiliatePendingReviewNotification,
  markAffiliatePendingReviewNotificationsRead,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/notifications"
import { Bell, CheckCheck } from "lucide-react"
import { affiliateNotificationLink } from "@/lib/affiliateApplicationDisplay"

function isAffiliateRow(row: AccountNotification) {
  return row.type === "affiliate" || /affiliate/i.test(String(row.title || ""))
}

export default function ProfileNotificationsPage() {
  const { storefrontUser: user } = useApp()
  const router = useRouter()
  const [rows, setRows] = useState<AccountNotification[]>([])
  const [loading, setLoading] = useState(true)
  const [marking, setMarking] = useState(false)

  const load = async () => {
    if (!user?.id) return
    setLoading(true)
    try {
      const res = await pb.collection("account_notifications").getFullList<AccountNotification>({
        filter: `user_id = "${user.id}"`,
        sort: "-created",
      })
      setRows(res || [])
    } catch {
      setRows([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    if (!user?.id) return
    const timer = window.setInterval(() => void load(), 12000)
    return () => window.clearInterval(timer)
  }, [user?.id])

  const displayRows = useMemo(() => dedupeNotificationsForDisplay(rows), [rows])
  const unreadCount = useMemo(() => countUnreadNotificationsForDisplay(rows), [rows])

  const handleMarkAllRead = async () => {
    if (!user?.id || marking || unreadCount === 0) return
    setMarking(true)
    try {
      await markAllNotificationsRead(user.id)
      await load()
      window.dispatchEvent(new CustomEvent(ACCOUNT_NOTIFICATIONS_CHANGED_EVENT))
    } finally {
      setMarking(false)
    }
  }

  const markRowReadInState = (ids: string[]) => {
    const idSet = new Set(ids)
    setRows((prev) => prev.map((r) => (idSet.has(r.id) ? { ...r, is_read: true } : r)))
  }

  const openNotification = async (row: AccountNotification) => {
    if (!user?.id) return

    const isAffiliate = isAffiliateRow(row)
    const isPendingReview = isAffiliatePendingReviewNotification(row)

    try {
      if (isPendingReview) {
        await markAffiliatePendingReviewNotificationsRead(user.id)
        markRowReadInState(
          rows.filter((r) => isAffiliatePendingReviewNotification(r)).map((r) => r.id)
        )
      } else if (!row.is_read && row.id) {
        await markNotificationRead(row.id)
        markRowReadInState([row.id])
      }
      window.dispatchEvent(new CustomEvent(ACCOUNT_NOTIFICATIONS_CHANGED_EVENT))
      await load()
    } catch {
      return
    }

    const href = isAffiliate
      ? affiliateNotificationLink(row.title, row.message)
      : row.link?.trim() || ""

    if (!href) return

    router.push(href)
  }

  return (
    <div className="p-6">
      <div className="mb-5 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Notifikasi</h1>
          <p className="text-sm text-gray-500">{unreadCount} belum dibaca</p>
        </div>
        <button
          type="button"
          onClick={handleMarkAllRead}
          disabled={marking || unreadCount === 0}
          className="inline-flex items-center gap-2 rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <CheckCheck className="h-4 w-4" />
          Tandai semua dibaca
        </button>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-gray-100 bg-gray-50 p-6 text-sm text-gray-500">
          Memuat notifikasi...
        </div>
      ) : displayRows.length === 0 ? (
        <div className="rounded-2xl border border-gray-100 bg-gray-50 p-6 text-sm text-gray-500">
          Belum ada notifikasi.
        </div>
      ) : (
        <div className="space-y-3">
          {displayRows.map((row) => {
            const affiliate = isAffiliateRow(row)
            const showAction = Boolean(row.link?.trim()) || affiliate
            const isPendingReview = isAffiliatePendingReviewNotification(row)

            return (
              <div
                key={row.id}
                className={`rounded-2xl border p-4 transition-colors ${
                  row.is_read ? "border-gray-100 bg-white" : "border-blue-200 bg-blue-50/50"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2">
                    <Bell
                      className={`mt-0.5 h-4 w-4 ${row.is_read ? "text-gray-400" : "text-blue-600"}`}
                    />
                    <div>
                      <p className="text-sm font-semibold text-gray-900">{row.title || "Informasi"}</p>
                      <p className="mt-1 text-sm text-gray-600">{row.message || "-"}</p>
                      {showAction ? (
                        <button
                          type="button"
                          className="mt-2 inline-block text-left text-xs font-semibold text-blue-600 hover:underline"
                          onClick={() => void openNotification(row)}
                        >
                          {affiliate ? "Lihat status pengajuan" : "Lihat detail"}
                        </button>
                      ) : null}
                      {isPendingReview && !row.is_read ? (
                        <p className="mt-1 text-[11px] text-slate-400">
                          Klik untuk menandai dibaca dan membuka status pengajuan
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <span className="shrink-0 text-xs text-gray-400">
                    {row.created ? new Date(row.created).toLocaleString("id-ID") : "-"}
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
