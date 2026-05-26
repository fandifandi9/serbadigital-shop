"use client"

import Link from "next/link"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { ArrowLeft, CornerUpLeft, Paperclip, Search } from "lucide-react"
import { pb } from "@/lib/pocketbase"
import {
  ADMIN_DISCUSSIONS_SEEN_EVENT,
  discussionGroupKey,
  discussionThreadTimestamp as threadTimestamp,
  isDiscussionUnreadForAdmin,
  markDiscussionGroupSeenLocally,
  markDiscussionRowsSeenLocally,
  parseDiscussionTs as parseTs,
  readDiscussionReadRowIds,
} from "@/lib/adminDiscussionUnread"
import { ADMIN_ACTIVITY_CHANGED_EVENT, ADMIN_ACTIVITY_COLLECTION } from "@/lib/adminActivity"
import { adminFetch } from "@/lib/adminFetch"
import { pbFile } from "@/lib/pbImage"
import { resolveDiscussionWhatsAppPhone, discussionContactLabel, formatWhatsAppPhoneDisplay } from "@/lib/whatsappInbox"
import { formatProductShareLines, productPublicUrl } from "@/lib/productShareLinks"
import WhatsAppBridgePanel from "@/components/admin/WhatsAppBridgePanel"

type Discussion = {
  id: string
  user_id?: string
  user_name?: string
  is_guest_contact?: boolean
  is_new_customer?: boolean
  admin_seen?: boolean
  guest_contact_method?: "wa" | "email" | string
  guest_contact_value?: string
  guest_topic?: string
  needs_admin_followup?: boolean
  product_id?: string
  product_name?: string
  product_image_url?: string
  product_price?: number
  message?: string
  admin_reply?: string
  status?: "open" | "replied" | "closed" | string
  created?: string
  updated?: string
}

type AccountGroup = {
  key: string
  displayName: string
  userId: string | null
  isGuestBucket: boolean
  threads: Discussion[]
  latestActivity: number
  unreadCount: number
}

type TimelineEntry =
  | { kind: "user"; id: string; row: Discussion; at: number }
  | { kind: "admin"; id: string; row: Discussion; at: number }

function accountDisplayName(threads: Discussion[], userId: string | null): string {
  if (userId) {
    return threads.find((t) => String(t.user_name || "").trim())?.user_name?.trim() || userId
  }
  const sorted = [...threads].sort((a, b) => threadTimestamp(b) - threadTimestamp(a))
  return discussionContactLabel(sorted[0] || threads[0] || {})
}

function rowsSignature(rows: Discussion[]): string {
  return rows.map((r) => `${r.id}:${r.updated || r.created}:${r.admin_reply || ""}:${r.admin_seen}`).join("|")
}

const CHAT_COLLECTION = "product_discussions"

function contactHref(row: Discussion): string {
  const method = String(row.guest_contact_method || "").toLowerCase()
  const value = String(row.guest_contact_value || "").trim()
  if (!value) return ""
  if (method === "email") return `mailto:${value}`
  const digits = value.replace(/[^\d+]/g, "")
  if (!digits) return ""
  return `https://wa.me/${digits.replace(/^\+/, "")}`
}

function formatChatTime(iso?: string): string {
  const d = new Date(iso || "")
  if (!Number.isFinite(d.getTime())) return ""
  return d.toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  })
}

type ProductCardMeta = {
  id: string
  title: string
  imageUrl?: string
  price?: number
  variantSummary?: string
}

const extractProductIdsFromText = (text: string): string[] => {
  const ids = new Set<string>()
  const re = /\/products\/([A-Za-z0-9_-]+)/g
  let m: RegExpExecArray | null = re.exec(text)
  while (m) {
    if (m[1]) ids.add(m[1])
    m = re.exec(text)
  }
  return Array.from(ids)
}

const stripProductLinesFromText = (text: string): string => {
  const lines = text.split("\n")
  const filtered = lines.filter((line) => {
    const l = line.trim()
    if (!l) return false
    if (/^link produk:/i.test(l)) return false
    if (/^https?:\/\/.*\/products\/[A-Za-z0-9_-]+/i.test(l)) return false
    if (/^\/products\/[A-Za-z0-9_-]+/i.test(l)) return false
    if (/^Rp\s[\d.,]+$/i.test(l)) return false
    return true
  })
  return filtered.join("\n").trim()
}

function defaultReplyThreadId(threads: Discussion[]): string | null {
  if (!threads.length) return null
  const unanswered = threads
    .filter((r) => !String(r.admin_reply || "").trim())
    .sort((a, b) => parseTs(b.created) - parseTs(a.created))
  if (unanswered[0]) return unanswered[0].id
  const latest = [...threads].sort((a, b) => parseTs(b.created) - parseTs(a.created))
  return latest[0]?.id ?? null
}

function buildTimeline(threads: Discussion[]): TimelineEntry[] {
  const sorted = [...threads].sort((a, b) => parseTs(a.created) - parseTs(b.created))
  const out: TimelineEntry[] = []
  for (const row of sorted) {
    const userAt = parseTs(row.created) || parseTs(row.updated)
    out.push({ kind: "user", id: `${row.id}-u`, row, at: userAt })
    const reply = String(row.admin_reply || "").trim()
    if (reply) {
      let adminAt = parseTs(row.updated)
      if (adminAt <= userAt) adminAt = userAt + 1
      out.push({ kind: "admin", id: `${row.id}-a`, row, at: adminAt })
    }
  }
  out.sort((a, b) => {
    if (a.at !== b.at) return a.at - b.at
    if (a.kind === b.kind) return a.row.id.localeCompare(b.row.id)
    return a.kind === "user" ? -1 : 1
  })
  return out
}

function applyLocalReadToRows(items: Discussion[]): Discussion[] {
  const readIds = readDiscussionReadRowIds()
  if (readIds.size === 0) return items
  return items.map((r) => (readIds.has(r.id) ? { ...r, admin_seen: true } : r))
}

export default function AdminDiscussionsPage() {
  const [rows, setRows] = useState<Discussion[]>([])
  const [loading, setLoading] = useState(true)
  const [replyMap, setReplyMap] = useState<Record<string, string>>({})
  const [savingId, setSavingId] = useState<string | null>(null)
  const [activeCollection, setActiveCollection] = useState(CHAT_COLLECTION)
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [seenTick, setSeenTick] = useState(0)
  const bumpSeenLocal = useCallback(() => setSeenTick((t) => t + 1), [])
  const [mobileShowChat, setMobileShowChat] = useState(false)
  const [activeTab, setActiveTab] = useState<"all" | "guest_lead">("all")

  const [replyCardDrafts, setReplyCardDrafts] = useState<ProductCardMeta[]>([])
  const [replyQuote, setReplyQuote] = useState<string>("")
  const [showAttachPanel, setShowAttachPanel] = useState(false)
  const [adminAttachSearch, setAdminAttachSearch] = useState("")
  const [adminAttachHits, setAdminAttachHits] = useState<
    Array<{ id: string; name_id?: string; name_en?: string; price?: number; image?: string[] }>
  >([])
  const [adminAttachLoading, setAdminAttachLoading] = useState(false)
  const [productCardMeta, setProductCardMeta] = useState<Record<string, ProductCardMeta>>({})
  const productFetchAttemptedRef = useRef<Set<string>>(new Set())
  const markGroupInFlightRef = useRef<string | null>(null)
  const selectedGroupRef = useRef<AccountGroup | null>(null)
  const markGroupSeenRef = useRef<(g: AccountGroup) => Promise<void>>(async () => {})
  const scrollRef = useRef<HTMLDivElement>(null)

  const load = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setLoading(true)
    try {
      const res = await pb.collection(CHAT_COLLECTION).getFullList<Discussion>({
        sort: "-updated,-created",
      })
      const next = applyLocalReadToRows(res || [])
      setRows((prev) => (opts?.silent && rowsSignature(prev) === rowsSignature(next) ? prev : next))
      setActiveCollection(CHAT_COLLECTION)
      if (opts?.silent && selectedGroupRef.current) {
        void markGroupSeenRef.current(selectedGroupRef.current)
      }
    } catch {
      if (!opts?.silent) setRows([])
    } finally {
      if (!opts?.silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
    const timer = window.setInterval(() => void load({ silent: true }), 8000)
    return () => window.clearInterval(timer)
  }, [load])

  const isUnreadRow = useCallback(
    (row: Discussion): boolean => {
      void seenTick
      return isDiscussionUnreadForAdmin(row)
    },
    [seenTick],
  )

  const grouped = useMemo(() => {
    const byUser = new Map<string, Discussion[]>()
    const byGuest = new Map<string, Discussion[]>()

    for (const row of rows) {
      const uid = String(row.user_id || "").trim()
      if (uid) {
        if (!byUser.has(uid)) byUser.set(uid, [])
        byUser.get(uid)!.push(row)
      } else {
        const gKey = discussionGroupKey(row)
        if (!byGuest.has(gKey)) byGuest.set(gKey, [])
        byGuest.get(gKey)!.push(row)
      }
    }

    const out: AccountGroup[] = []

    for (const [userId, threads] of byUser) {
      threads.sort((a, b) => threadTimestamp(b) - threadTimestamp(a))
      out.push({
        key: `user:${userId}`,
        displayName: accountDisplayName(threads, userId),
        userId,
        isGuestBucket: false,
        threads,
        latestActivity: Math.max(0, ...threads.map(threadTimestamp)),
        unreadCount: threads.filter(isUnreadRow).length,
      })
    }

    for (const [gKey, threads] of byGuest) {
      threads.sort((a, b) => threadTimestamp(b) - threadTimestamp(a))
      out.push({
        key: gKey,
        displayName: accountDisplayName(threads, null),
        userId: null,
        isGuestBucket: true,
        threads,
        latestActivity: Math.max(0, ...threads.map(threadTimestamp)),
        unreadCount: threads.filter(isUnreadRow).length,
      })
    }

    out.sort((a, b) => b.latestActivity - a.latestActivity)
    return out
  }, [rows, isUnreadRow])

  const isGuestLeadThread = (row: Discussion) =>
    Boolean(row.needs_admin_followup) || String(row.guest_contact_value || "").trim().length > 0

  const filteredGroups = useMemo(() => {
    if (activeTab === "all") return grouped
    const onlyLead = grouped
      .map((g) => ({
        ...g,
        threads: g.threads.filter(isGuestLeadThread),
      }))
      .filter((g) => g.threads.length > 0)
      .map((g) => ({
        ...g,
        latestActivity: Math.max(0, ...g.threads.map(threadTimestamp)),
        unreadCount: g.threads.filter(isUnreadRow).length,
      }))
    return onlyLead.sort((a, b) => b.latestActivity - a.latestActivity)
  }, [activeTab, grouped, isUnreadRow])

  useEffect(() => {
    if (!filteredGroups.length) {
      setSelectedKey(null)
      return
    }
    if (selectedKey === null) {
      setSelectedKey(filteredGroups[0]?.key ?? null)
      return
    }
    if (!filteredGroups.some((g) => g.key === selectedKey)) {
      setSelectedKey(filteredGroups[0]?.key ?? null)
    }
  }, [filteredGroups, selectedKey])

  const totalUnread = useMemo(
    () => filteredGroups.reduce((sum, g) => sum + g.unreadCount, 0),
    [filteredGroups]
  )
  const totalGuestLead = useMemo(
    () => grouped.reduce((sum, g) => sum + g.threads.filter(isGuestLeadThread).length, 0),
    [grouped]
  )

  const selectedGroup = useMemo(
    () => filteredGroups.find((g) => g.key === selectedKey) ?? null,
    [filteredGroups, selectedKey]
  )

  selectedGroupRef.current = selectedGroup

  const computedReplyTargetId = useMemo(
    () => defaultReplyThreadId(selectedGroup?.threads ?? []),
    [selectedGroup]
  )

  const replyTargetId = computedReplyTargetId

  const timeline = useMemo(
    () => (selectedGroup ? buildTimeline(selectedGroup.threads) : []),
    [selectedGroup]
  )

  const timelineProductIds = useMemo(() => {
    const ids = new Set<string>()
    for (const entry of timeline) {
      const r = entry.row
      if (entry.kind === "user") {
        const extracted = extractProductIdsFromText(String(r.message || ""))
        for (const id of extracted) ids.add(id)
        if (extracted.length === 0 && r.product_id) ids.add(String(r.product_id))
      } else {
        const extracted = extractProductIdsFromText(String(r.admin_reply || ""))
        for (const id of extracted) ids.add(id)
        if (extracted.length === 0 && r.product_id) ids.add(String(r.product_id))
      }
    }
    // fallback: include product_id of selected group threads
    if (selectedGroup?.threads) {
      for (const t of selectedGroup.threads) {
        if (t.product_id) ids.add(String(t.product_id))
      }
    }
    for (const c of replyCardDrafts) ids.add(c.id)
    return Array.from(ids)
  }, [timeline, selectedGroup, replyCardDrafts])

  useEffect(() => {
    // fetch missing product meta for rendering cards (image, price, variant summary)
    const missing = timelineProductIds.filter(
      (id) => !productFetchAttemptedRef.current.has(id),
    )
    if (missing.length === 0) return
    for (const id of missing) productFetchAttemptedRef.current.add(id)

    let cancelled = false
    void (async () => {
      const entries = await Promise.all(
        missing.map(async (id): Promise<ProductCardMeta> => {
          try {
            const product = await pb.collection("products").getOne<{
              id: string
              name_id?: string
              name_en?: string
              price?: number
              image?: string[]
            }>(id, { fields: "id,name_id,name_en,price,image" })

            let variantSummary = ""
            try {
              const variantRes = await pb.collection("product_variants").getList<{
                id: string
                name?: string
                value?: string
                stock?: number
              }>(1, 50, {
                filter: `product_id = "${id}" && is_active = true`,
                sort: "sort_order,created",
                fields: "id,name,value,stock",
              })
              const variantNames = (variantRes.items || [])
                .map((v) => [v.name, v.value].filter(Boolean).join(": ").trim())
                .filter(Boolean)
              if (variantNames.length) {
                variantSummary =
                  variantNames.length >= 4 ? `${variantNames.slice(0, 3).join(" · ")} · +lainnya` : variantNames.join(" · ")
              }
            } catch {
              variantSummary = ""
            }

            return {
              id,
              title: product.name_id || product.name_en || id,
              imageUrl: product.image?.[0] ? pbFile("products", id, product.image[0]) : "",
              price: typeof product.price === "number" ? product.price : undefined,
              variantSummary,
            }
          } catch {
            return { id, title: "Produk tidak ditemukan", variantSummary: "" }
          }
        }),
      )
      if (cancelled) return
      setProductCardMeta((prev) => {
        const next = { ...prev }
        for (const e of entries) next[e.id] = e
        return next
      })
    })()
    return () => {
      cancelled = true
    }
  }, [timelineProductIds])

  useEffect(() => {
    // Jangan campur lampiran produk untuk thread balasan yang berbeda.
    setReplyCardDrafts([])
    setAdminAttachSearch("")
    setAdminAttachHits([])
    setAdminAttachLoading(false)
    setReplyQuote("")
    setShowAttachPanel(false)
  }, [replyTargetId])

  useEffect(() => {
    const q = adminAttachSearch.trim()
    if (!selectedGroup) return
    if (q.length < 2) {
      setAdminAttachHits([])
      setAdminAttachLoading(false)
      return
    }
    setAdminAttachLoading(true)
    let cancelled = false
    const tid = window.setTimeout(() => {
      void (async () => {
        try {
          const safe = q.replace(/"/g, '\\"')
          const res = await pb.collection("products").getList(1, 8, {
            filter: `is_active = true && (name_id ~ "${safe}" || name_en ~ "${safe}")`,
            fields: "id,name_id,name_en,price,image",
            sort: "-created",
          })
          if (!cancelled) setAdminAttachHits(res.items || [])
        } catch {
          if (!cancelled) setAdminAttachHits([])
        } finally {
          if (!cancelled) setAdminAttachLoading(false)
        }
      })()
    }, 350)

    return () => {
      cancelled = true
      window.clearTimeout(tid)
    }
  }, [adminAttachSearch, selectedGroup])

  const replyTargetRow = useMemo(
    () => selectedGroup?.threads.find((r) => r.id === replyTargetId) ?? null,
    [selectedGroup, replyTargetId]
  )

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    el.scrollTop = el.scrollHeight
  }, [selectedKey, timeline.length, rows.length])

  const markGroupSeen = useCallback(async (g: AccountGroup) => {
    if (markGroupInFlightRef.current === g.key) return

    markGroupInFlightRef.current = g.key
    const activityTs = Math.max(Date.now(), ...g.threads.map(threadTimestamp))
    const targets = g.threads.filter((t) => isDiscussionUnreadForAdmin(t))
    const ids = targets.map((t) => t.id)
    const idSet = new Set(ids)

    try {
      markDiscussionGroupSeenLocally(g.key, activityTs)

      if (ids.length > 0) {
        markDiscussionRowsSeenLocally(ids, targets, activityTs)
        setRows((prev) =>
          prev.map((r) => (idSet.has(r.id) ? { ...r, admin_seen: true } : r)),
        )

        await Promise.all(
          targets.map(async (t) => {
            try {
              await pb.collection(activeCollection).update(t.id, { admin_seen: true })
            } catch {
              /* schema tanpa admin_seen */
            }
          }),
        )

        try {
          const refFilter = ids.map((id) => `ref_id = "${id.replace(/"/g, '\\"')}"`).join(" || ")
          const activities = await pb.collection(ADMIN_ACTIVITY_COLLECTION).getFullList<{ id: string }>({
            filter: `type = "discussion" && is_read = false && (${refFilter})`,
            fields: "id",
          })
          await Promise.all(
            (activities || []).map((a) =>
              pb.collection(ADMIN_ACTIVITY_COLLECTION).update(a.id, { is_read: true }),
            ),
          )
        } catch {
          /* opsional */
        }
      }

      bumpSeenLocal()

      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent(ADMIN_DISCUSSIONS_SEEN_EVENT))
        window.dispatchEvent(new CustomEvent(ADMIN_ACTIVITY_CHANGED_EVENT))
      }
    } finally {
      markGroupInFlightRef.current = null
    }
  }, [activeCollection, bumpSeenLocal])

  markGroupSeenRef.current = markGroupSeen

  useEffect(() => {
    if (!selectedGroup) return
    void markGroupSeen(selectedGroup)
  }, [selectedGroup?.key, markGroupSeen])

  const selectGroup = (g: AccountGroup) => {
    setSelectedKey(g.key)
    setMobileShowChat(true)
    void markGroupSeen(g)
  }

  const pickAdminAttachProduct = (hit: {
    id: string
    name_id?: string
    name_en?: string
    price?: number
    image?: string[]
  }) => {
    const title = (hit.name_en || hit.name_id || hit.id) as string
    const thumb = hit.image?.[0] ? pbFile("products", hit.id, hit.image[0]) : ""
    setReplyCardDrafts((prev) => {
      if (prev.some((p) => p.id === hit.id)) return prev
      const meta = productCardMeta[hit.id]
      return [
        ...prev,
        {
          id: hit.id,
          title: meta?.title || title,
          imageUrl: meta?.imageUrl || thumb,
          price: typeof meta?.price === "number" ? meta.price : Number(hit.price) || 0,
          variantSummary: meta?.variantSummary || "",
        },
      ]
    })
    setAdminAttachSearch("")
    setAdminAttachHits([])
  }

  const saveReply = async (row: Discussion) => {
    const text = (replyMap[row.id] || "").trim()
    const quoteLine = replyQuote.trim() ? `↪ Balas: "${replyQuote.trim()}"` : ""
    const cardLines = formatProductShareLines(replyCardDrafts)
    const finalText = [quoteLine, text, ...cardLines].filter(Boolean).join("\n").trim()
    if (!finalText) return alert("Balasan tidak boleh kosong")
    setSavingId(row.id)
    try {
      try {
        await pb.collection(activeCollection).update(row.id, {
          admin_reply: finalText,
          status: "replied",
          admin_seen: true,
        })
      } catch {
        await pb.collection(activeCollection).update(row.id, {
          admin_reply: finalText,
          status: "replied",
        })
      }
      const waPhone = resolveDiscussionWhatsAppPhone(row)
      if (waPhone) {
        const waRes = await adminFetch("/api/whatsapp/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ discussionId: row.id, text: finalText, phone: waPhone }),
        })
        if (!waRes.ok) {
          const waJson = (await waRes.json().catch(() => ({}))) as { error?: string }
          alert(
            waJson.error ||
              "Balasan tersimpan di dashboard, tetapi gagal dikirim ke WhatsApp. Cek koneksi QR bridge.",
          )
        }
      } else {
        alert(
          "Balasan tersimpan. Nomor WhatsApp pelanggan tidak dikenali — pastikan pesan masuk lewat WA bridge atau isi kontak WA.",
        )
      }
      setReplyMap((prev) => {
        const next = { ...prev }
        delete next[row.id]
        return next
      })
      markDiscussionRowsSeenLocally([row.id], [row])
      markDiscussionGroupSeenLocally(discussionGroupKey(row))
      bumpSeenLocal()
      setReplyCardDrafts([])
      setReplyQuote("")
      await load()
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent(ADMIN_DISCUSSIONS_SEEN_EVENT))
      }
    } catch {
      alert("Gagal menyimpan balasan")
    } finally {
      setSavingId(null)
    }
  }

  const anyNewCustomerInGroup = (g: AccountGroup) =>
    g.threads.some((t) => String(t.user_id || "").trim() && Boolean(t.is_new_customer))

  const setReplyFromBubble = (rowId: string, raw: string) => {
    const preview = (stripProductLinesFromText(raw || "") || raw || "-").replace(/\s+/g, " ").slice(0, 100)
    const row = rows.find((r) => r.id === rowId)
    if (row) {
      markDiscussionRowsSeenLocally([rowId], [row])
      markDiscussionGroupSeenLocally(discussionGroupKey(row))
      bumpSeenLocal()
    }
    setReplyQuote(preview)
  }

  const listPreview = (g: AccountGroup) => {
    const t = g.threads[0]
    const raw = String(t?.message || "").replace(/\s+/g, " ").trim()
    return raw.length > 72 ? `${raw.slice(0, 72)}…` : raw || "—"
  }

  const groupPhone = (g: AccountGroup) => {
    const row = g.threads.find((t) => resolveDiscussionWhatsAppPhone(t))
    return row ? formatWhatsAppPhoneDisplay(resolveDiscussionWhatsAppPhone(row)) : ""
  }

  const groupWaHref = (g: AccountGroup) => {
    const row = g.threads.find((t) => contactHref(t))
    return row ? contactHref(row) : ""
  }

  return (
    <div className="-mx-4 flex h-[calc(100dvh-5rem)] flex-col overflow-hidden sm:-mx-6 lg:-mx-8">
      <WhatsAppBridgePanel compactWhenConnected />
      <div className="flex shrink-0 flex-wrap items-end justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2 sm:px-4">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Diskusi & WhatsApp</h1>
          {!loading && rows.length > 0 ? (
            <p className="text-[11px] text-slate-500">
              {filteredGroups.length} percakapan
              {totalUnread > 0 ? (
                <span className="font-semibold text-rose-700"> · {totalUnread} baru</span>
              ) : null}
            </p>
          ) : null}
        </div>
        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
          <button
            type="button"
            onClick={() => setActiveTab("all")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              activeTab === "all" ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Semua Diskusi
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("guest_lead")}
            className={`ml-1 rounded-lg px-3 py-1.5 text-xs font-semibold ${
              activeTab === "guest_lead" ? "bg-emerald-700 text-white" : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Lead Tamu ({totalGuestLead})
          </button>
        </div>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">Memuat diskusi...</div>
      ) : filteredGroups.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
          {activeTab === "guest_lead" ? "Belum ada lead tamu yang perlu follow-up." : "Belum ada diskusi masuk."}
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden border-t border-slate-200 bg-white md:flex-row">
          <aside
            className={`flex w-full shrink-0 flex-col border-slate-200 bg-slate-50/90 md:h-full md:w-[280px] md:border-r ${mobileShowChat ? "hidden md:flex" : "flex max-h-[38vh] md:max-h-none"}`}
          >
            <div className="border-b border-slate-200/80 px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Percakapan
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {filteredGroups.map((g) => {
                const active = g.key === selectedKey
                return (
                  <button
                    key={g.key}
                    type="button"
                    onClick={() => selectGroup(g)}
                    className={`flex w-full gap-3 border-b border-slate-100 px-3 py-3 text-left transition-colors hover:bg-white ${active ? "bg-white shadow-[inset_3px_0_0_0_rgb(15_118_110)]" : ""}`}
                  >
                    <div
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-300 text-sm font-bold text-slate-800"
                      aria-hidden
                    >
                      {g.displayName.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-slate-900">{g.displayName}</span>
                        {g.unreadCount > 0 ? (
                          <span className="flex h-5 min-w-[1.25rem] shrink-0 items-center justify-center rounded-full bg-emerald-600 px-1.5 text-[10px] font-bold text-white">
                            {g.unreadCount}
                          </span>
                        ) : null}
                      </div>
                      {groupPhone(g) && !g.displayName.includes(groupPhone(g)) ? (
                        <p className="truncate text-[10px] text-slate-400">{groupPhone(g)}</p>
                      ) : null}
                      <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">{listPreview(g)}</p>
                    </div>
                  </button>
                )
              })}
            </div>
          </aside>

          <section
            className={`flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[#ece5dd]/60 ${mobileShowChat ? "flex" : "hidden md:flex"}`}
          >
            {!selectedGroup ? (
              <div className="flex flex-1 items-center justify-center p-8 text-sm text-slate-500">
                Pilih percakapan
              </div>
            ) : (
              <>
                <header className="flex shrink-0 items-center gap-3 border-b border-slate-200/80 bg-slate-100/95 px-3 py-2.5">
                  <button
                    type="button"
                    aria-label="Kembali ke daftar"
                    className="rounded-lg p-2 text-slate-600 hover:bg-slate-200/80 md:hidden"
                    onClick={() => setMobileShowChat(false)}
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </button>
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-300 text-sm font-bold text-slate-800"
                    aria-hidden
                  >
                    {selectedGroup.displayName.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900">{selectedGroup.displayName}</p>
                    <div className="mt-0.5 flex flex-wrap gap-1">
                      {selectedGroup.isGuestBucket ? (
                        <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-semibold text-violet-800">
                          Tamu WA
                        </span>
                      ) : null}
                      {groupPhone(selectedGroup) ? (
                        groupWaHref(selectedGroup) ? (
                          <a
                            href={groupWaHref(selectedGroup)}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[10px] font-medium text-emerald-700 underline"
                          >
                            {groupPhone(selectedGroup)}
                          </a>
                        ) : (
                          <span className="text-[10px] text-slate-600">{groupPhone(selectedGroup)}</span>
                        )
                      ) : null}
                      {!selectedGroup.isGuestBucket && anyNewCustomerInGroup(selectedGroup) ? (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                          Pengguna baru
                        </span>
                      ) : null}
                      <span className="text-[10px] text-slate-500">{selectedGroup.threads.length} pesan</span>
                    </div>
                  </div>
                </header>

                <div
                  ref={scrollRef}
                  className="min-h-0 flex-1 overflow-y-auto px-3 py-4"
                  style={{
                    backgroundImage: "radial-gradient(circle at 1px 1px, rgb(0 0 0 / 0.04) 1px, transparent 0)",
                    backgroundSize: "14px 14px",
                  }}
                >
                  <div className="mx-auto flex max-w-3xl flex-col gap-2">
                    {timeline.map((entry) => {
                      if (entry.kind === "user") {
                        const row = entry.row
                        const unread = isUnreadRow(row)
                        const timeLabel = formatChatTime(row.created)
                        const rawMessage = String(row.message || "")
                        const cleanMessage = stripProductLinesFromText(rawMessage) || "—"
                        const parsedIds = extractProductIdsFromText(rawMessage)
                        const fallbackId = row.product_id ? String(row.product_id) : ""
                        const cardIds = parsedIds.length ? parsedIds : fallbackId ? [fallbackId] : []
                        return (
                          <div key={entry.id} className="flex justify-start">
                            <div className="max-w-[min(92%,28rem)]">
                              <div
                                className={`rounded-2xl rounded-tl-md border px-3 py-2 shadow-sm ${
                                  unread ? "border-rose-200 bg-white ring-1 ring-rose-100" : "border-slate-200/80 bg-white"
                                }`}
                              >
                                <p className="mb-1 text-[10px] font-semibold text-emerald-800">
                                  {discussionContactLabel(row)}
                                </p>
                                <div className="mb-1 flex justify-end">
                                  <button
                                    type="button"
                                    onClick={() => setReplyFromBubble(row.id, rawMessage)}
                                    className="rounded p-1 text-slate-500 hover:bg-slate-100"
                                    title="Balas pesan ini"
                                  >
                                    <CornerUpLeft className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                                <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800">{cleanMessage || "—"}</p>
                                {cardIds.length ? (
                                  <div className="mt-2 space-y-1">
                                    {cardIds.map((pid) => {
                                      const meta = productCardMeta[pid]
                                      const title = meta?.title || `Produk ${pid}`
                                      const imageUrl = meta?.imageUrl
                                      const price = meta?.price
                                      const variantSummary = meta?.variantSummary
                                      return (
                                        <Link
                                          key={`${entry.id}-ucard-${pid}`}
                                          href={`/products/${pid}`}
                                          target="_blank"
                                          rel="noreferrer"
                                          className="block rounded-lg border border-slate-200 bg-slate-50/90 p-2 hover:bg-slate-50"
                                        >
                                          <div className="flex gap-2">
                                            <div className="h-11 w-11 shrink-0 overflow-hidden rounded-md bg-slate-200">
                                              {imageUrl ? (
                                                // eslint-disable-next-line @next/next/no-img-element
                                                <img src={imageUrl} alt="" className="h-full w-full object-cover" />
                                              ) : null}
                                            </div>
                                            <div className="min-w-0 flex-1">
                                              <p className="truncate font-semibold text-slate-800">{title}</p>
                                              {typeof price === "number" && price > 0 ? (
                                                <p className="mt-0.5 text-[10px] font-semibold text-emerald-700">
                                                  Rp {price.toLocaleString("id-ID")}
                                                </p>
                                              ) : null}
                                              {variantSummary ? (
                                                <p className="mt-0.5 line-clamp-2 text-[10px] text-slate-600">
                                                  Varian: {variantSummary}
                                                </p>
                                              ) : null}
                                            </div>
                                          </div>
                                        </Link>
                                      )
                                    })}
                                  </div>
                                ) : null}
                                {(row.needs_admin_followup || String(row.guest_contact_value || "").trim()) ? (
                                  <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] text-amber-900">
                                    <p className="font-semibold">
                                      Follow-up luar aplikasi ({String(row.guest_contact_method || "").toUpperCase() || "KONTAK"})
                                    </p>
                                    <p className="mt-0.5 break-all">{row.guest_contact_value || "-"}</p>
                                    {contactHref(row) ? (
                                      <a
                                        href={contactHref(row)}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="mt-1 inline-block font-semibold text-amber-800 underline-offset-2 hover:underline"
                                      >
                                        Hubungi sekarang
                                      </a>
                                    ) : null}
                                  </div>
                                ) : null}
                                <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 border-t border-slate-100 pt-2 text-[10px] text-slate-400">
                                  <span>{timeLabel}</span>
                                  <span className="rounded-full bg-slate-100 px-1.5 py-0 font-medium text-slate-600">
                                    {row.status || "open"}
                                  </span>
                                  {unread ? (
                                    <span className="font-semibold text-rose-600">Baru</span>
                                  ) : null}
                                </div>
                              </div>
                            </div>
                          </div>
                        )
                      }

                      const row = entry.row
                      const rawReply = String(row.admin_reply || "")
                      const cleanReply = stripProductLinesFromText(rawReply)
                      const parsedIds = extractProductIdsFromText(rawReply)
                      const fallbackId = row.product_id ? String(row.product_id) : ""
                      const cardIds = parsedIds.length ? parsedIds : fallbackId ? [fallbackId] : []
                      return (
                        <div key={entry.id} className="flex justify-end">
                          <div className="max-w-[min(92%,28rem)]">
                            <div className="rounded-2xl rounded-tr-md bg-emerald-700 px-3 py-2 text-sm text-white shadow-sm">
                              <div className="mb-1 flex justify-end">
                                <button
                                  type="button"
                                  onClick={() => setReplyFromBubble(row.id, rawReply)}
                                  className="rounded p-1 text-emerald-100 hover:bg-white/10"
                                  title="Balas pesan ini"
                                >
                                  <CornerUpLeft className="h-3.5 w-3.5" />
                                </button>
                              </div>
                              {rawReply.trim() ? (
                                <p className="whitespace-pre-wrap leading-relaxed">{cleanReply || "—"}</p>
                              ) : (
                                <p className="text-emerald-100/90">—</p>
                              )}
                              {cardIds.length ? (
                                <div className="mt-2 space-y-1">
                                  {cardIds.map((pid) => {
                                    const meta = productCardMeta[pid]
                                    const title = meta?.title || `Produk ${pid}`
                                    const imageUrl = meta?.imageUrl
                                    const price = meta?.price
                                    const variantSummary = meta?.variantSummary
                                    return (
                                      <Link
                                        key={`${entry.id}-acard-${pid}`}
                                        href={`/products/${pid}`}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="block rounded-lg border border-white/15 bg-white/10 p-2 hover:bg-white/15"
                                      >
                                        <div className="flex gap-2">
                                          <div className="h-11 w-11 shrink-0 overflow-hidden rounded-md bg-black/10">
                                            {imageUrl ? (
                                              // eslint-disable-next-line @next/next/no-img-element
                                              <img src={imageUrl} alt="" className="h-full w-full object-cover" />
                                            ) : null}
                                          </div>
                                          <div className="min-w-0 flex-1">
                                            <p className="truncate font-semibold text-white">{title}</p>
                                            {typeof price === "number" && price > 0 ? (
                                              <p className="mt-0.5 text-[10px] font-semibold text-emerald-100">
                                                Rp {price.toLocaleString("id-ID")}
                                              </p>
                                            ) : null}
                                            {variantSummary ? (
                                              <p className="mt-0.5 line-clamp-2 text-[10px] text-emerald-50/85">
                                                Varian: {variantSummary}
                                              </p>
                                            ) : null}
                                          </div>
                                        </div>
                                      </Link>
                                    )
                                  })}
                                </div>
                              ) : null}
                              <p className="mt-1.5 text-right text-[10px] text-emerald-100/85">
                                {formatChatTime(row.updated || row.created)} · Anda
                              </p>
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                <footer className="relative shrink-0 border-t border-slate-200/90 bg-[#f0f0f0] p-2">
                  <div className="mx-auto max-w-3xl space-y-1.5">
                    {replyQuote ? (
                      <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                        <p className="line-clamp-1">Membalas: {replyQuote}</p>
                        <button
                          type="button"
                          onClick={() => setReplyQuote("")}
                          className="shrink-0 font-semibold text-rose-600 hover:underline"
                        >
                          Batal
                        </button>
                      </div>
                    ) : null}

                    <div className="flex items-center gap-2">
                      <input
                        value={replyTargetId ? (replyMap[replyTargetId] ?? "") : ""}
                        onChange={(e) =>
                          replyTargetId
                            ? setReplyMap((prev) => ({ ...prev, [replyTargetId]: e.target.value }))
                            : undefined
                        }
                        disabled={!replyTargetId}
                        placeholder="Tulis balasan seperti di aplikasi chatting…"
                        className="min-w-0 flex-1 rounded-full border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-emerald-500 disabled:bg-slate-100"
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault()
                            if (replyTargetRow) void saveReply(replyTargetRow)
                          }
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowAttachPanel((v) => !v)}
                        disabled={!replyTargetId}
                        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-60"
                        title="Lampirkan produk"
                      >
                        <Paperclip className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={!replyTargetRow || savingId === replyTargetRow.id}
                        onClick={() => replyTargetRow && void saveReply(replyTargetRow)}
                        className="shrink-0 rounded-full bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                      >
                        {replyTargetRow && savingId === replyTargetRow.id ? "…" : "Kirim"}
                      </button>
                    </div>

                    {(showAttachPanel || replyCardDrafts.length > 0) ? (
                      <div className="rounded-lg border border-slate-200 bg-white p-2">
                        <div className="relative flex-1">
                          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
                          <input
                            type="search"
                            value={adminAttachSearch}
                            onChange={(e) => setAdminAttachSearch(e.target.value)}
                            disabled={!replyTargetId}
                            placeholder="Cari produk..."
                            className="h-9 w-full rounded-lg border border-slate-200 bg-gray-50 py-2 pl-8 pr-2 text-xs outline-none focus:border-emerald-500 disabled:bg-slate-100"
                            autoComplete="off"
                          />
                        </div>
                        {adminAttachLoading ? (
                          <p className="mt-1 text-[10px] text-gray-500">Mencari...</p>
                        ) : null}
                        {adminAttachHits.length > 0 ? (
                          <ul className="mt-2 max-h-[120px] space-y-1 overflow-y-auto rounded-lg border border-slate-100 bg-gray-50 p-1">
                            {adminAttachHits.map((item) => {
                              const title = item.name_en || item.name_id || item.id
                              const mini = item.image?.[0] ? pbFile("products", item.id, item.image[0]) : ""
                              const already = replyCardDrafts.some((c) => c.id === item.id)
                              return (
                                <li key={item.id}>
                                  <button
                                    type="button"
                                    disabled={!replyTargetId || already}
                                    onClick={() =>
                                      pickAdminAttachProduct({
                                        id: item.id,
                                        name_en: item.name_en,
                                        name_id: item.name_id,
                                        price: item.price,
                                        image: item.image,
                                      })
                                    }
                                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition hover:bg-white disabled:opacity-60"
                                  >
                                    <span className="h-10 w-10 shrink-0 overflow-hidden rounded-md bg-gray-200">
                                      {mini ? (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img src={mini} alt="" className="h-full w-full object-cover" />
                                      ) : null}
                                    </span>
                                    <span className="min-w-0 flex-1">
                                      <span className="line-clamp-2 text-[11px] font-medium text-gray-900">{title}</span>
                                      {typeof item.price === "number" ? (
                                        <span className="block text-[10px] font-semibold text-red-700">
                                          Rp {item.price.toLocaleString("id-ID")}
                                        </span>
                                      ) : null}
                                    </span>
                                  </button>
                                </li>
                              )
                            })}
                          </ul>
                        ) : null}
                        {replyCardDrafts.length > 0 ? (
                          <div className="mt-2 space-y-1">
                            {replyCardDrafts.map((card) => (
                              <div
                                key={card.id}
                                className="flex items-center gap-2 rounded-md bg-emerald-50 px-2 py-1.5"
                              >
                                <span className="h-10 w-10 shrink-0 overflow-hidden rounded-md bg-white">
                                  {card.imageUrl ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img src={card.imageUrl} alt="" className="h-full w-full object-cover" />
                                  ) : null}
                                </span>
                                <div className="min-w-0 flex-1">
                                  <p className="line-clamp-1 text-[11px] font-semibold text-slate-900">{card.title}</p>
                                  {((card.variantSummary || productCardMeta[card.id]?.variantSummary) || "").trim() ? (
                                    <p className="line-clamp-2 text-[10px] text-slate-600">
                                      Varian: {card.variantSummary || productCardMeta[card.id]?.variantSummary}
                                    </p>
                                  ) : null}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setReplyCardDrafts((prev) => prev.filter((c) => c.id !== card.id))}
                                  className="shrink-0 text-[10px] font-semibold text-rose-600 hover:underline"
                                >
                                  Hapus
                                </button>
                              </div>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    ) : null}

                  </div>
                </footer>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
