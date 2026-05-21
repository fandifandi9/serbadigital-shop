"use client"

import { useEffect, useRef, useState } from "react"
import { useApp } from "@/context/AppContext"
import { useCart } from "@/context/CartContext"
import {
  Bell,
  CornerUpLeft,
  Globe,
  Menu,
  MessageCircle,
  Paperclip,
  Search,
  SendHorizontal,
  ShoppingCart,
  X,
} from "lucide-react"
import { ChatProductPreviewCard } from "./ChatProductPreviewCard"
import {
  CHAT_OPEN_WIDGET_EVENT,
  CHAT_PRODUCT_CONTEXT_EVENT,
  GUEST_CHAT_MESSAGES_KEY,
  hydrateChatProductContextImage,
  readChatProductContext,
  resetChatPersistenceForIdentityChange,
  writeChatProductContext,
  type ChatProductContextPayload,
} from "@/lib/chatProductContext"
import { escapePbString } from "@/lib/categories"
import { pb, pbFile, pocketBaseAuthorizationHeader } from "@/lib/pocketbase"
import type { AccountNotification } from "@/lib/notifications"
import {
  ACCOUNT_NOTIFICATIONS_CHANGED_EVENT,
  countUnreadNotificationsForDisplay,
  markChatReplyNotificationsRead,
} from "@/lib/notifications"
import { usePathname, useRouter } from "next/navigation"
import Link from "next/link"
import BrandMark from "@/components/brand/BrandMark"
import { AUTH_LOGOUT_EVENT, signOutToHome } from "@/lib/authNavigation"

const chatOpeningMessage = (l: string) =>
  l === "EN"
    ? "Hi! Ask us anything—you don't need to pick a product first. Discussing one specific item? Use search below or «Ask in chat» on a product card (optional)."
    : "Halo! Silakan tanya apa saja—produk tidak wajib. Mau bahas satu barang tertentu? Lampir lewat kotak «Cari produk untuk dibahas» di bawah atau tombol biru «Tanya produk» (opsional)."

const guestFaq = (l: string) =>
  l === "EN"
    ? [
        {
          q: "Is this product still available?",
          a: "Availability and variants change quickly. Attach a product (optional) and write your preferred variant so admin can confirm exact availability.",
        },
        {
          q: "How long is shipping?",
          a: "Tell us your city/subdistrict in chat. Admin will estimate shipping duration and courier options.",
        },
        {
          q: "Can I order without account?",
          a: "For checkout and history, account is still recommended. But for pre-sales details, you can leave WA/email and admin will contact you.",
        },
        {
          q: "Can I discuss bulk or custom request?",
          a: "Yes. Click \"Pertanyaan lain\" and leave your WA/email with request details. Admin will follow up directly.",
        },
      ]
    : [
        {
          q: "Apakah barang ini masih ready?",
          a: "Ketersediaan dan varian bisa cepat berubah. Lampirkan produk (opsional), lalu tulis varian yang diinginkan agar admin cek ketersediaan paling akurat.",
        },
        {
          q: "Berapa lama pengiriman?",
          a: "Kirim lokasi kota/kecamatan di chat. Admin akan bantu estimasi durasi kirim dan opsi kurir.",
        },
        {
          q: "Bisa pesan tanpa akun?",
          a: "Untuk checkout dan riwayat, akun tetap disarankan. Tapi untuk tanya detail awal, kamu bisa tinggalkan WA/email dan admin akan follow-up.",
        },
        {
          q: "Bisa diskusi order banyak/custom?",
          a: "Bisa. Klik \"Pertanyaan lain\" lalu isi WA/email dan detail kebutuhan, admin akan menghubungi langsung.",
        },
      ]

type ChatAttachProductHit = {
  id: string
  name_id?: string
  name_en?: string
  price?: number
  image?: string[]
}

type DiscussionChatRow = {
  id: string
  user_id?: string
  message?: string
  admin_reply?: string
  created?: string
  updated?: string
}

type ChatBubble = { from: "bot" | "me"; text: string; at?: string }
type ChatReplyRef = { from: "bot" | "me"; preview: string }

type SelectedChatCard = {
  id: string
  title: string
  imageUrl?: string
  price?: number
  variantSummary?: string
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
    return true
  })
  return filtered.join("\n").trim()
}

export default function Navbar() {
  const router = useRouter()
  const { lang, setLang, setShowLogin, storefrontUser, setUser } = useApp()
  const user = storefrontUser
  const { items } = useCart()

  const [scrolled, setScrolled] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [openUser, setOpenUser] = useState(false)
  const [unreadNotifCount, setUnreadNotifCount] = useState(0)
  const [chatUnreadCount, setChatUnreadCount] = useState(0)
  const [chatOpen, setChatOpen] = useState(false)
  const [chatInput, setChatInput] = useState("")
  const [chatSending, setChatSending] = useState(false)
  const [chatContext, setChatContext] = useState<ChatProductContextPayload | null>(null)
  const [chatAttachSearch, setChatAttachSearch] = useState("")
  const [chatAttachHits, setChatAttachHits] = useState<ChatAttachProductHit[]>([])
  const [chatAttachLoading, setChatAttachLoading] = useState(false)
  const [showChatAttachPanel, setShowChatAttachPanel] = useState(false)
  const [chatCardDrafts, setChatCardDrafts] = useState<SelectedChatCard[]>([])
  const [productCardMeta, setProductCardMeta] = useState<Record<string, ProductCardMeta>>({})
  const [chatMessages, setChatMessages] = useState<ChatBubble[]>([
    { from: "bot", text: chatOpeningMessage(lang), at: new Date().toISOString() },
  ])
  const [memberReplyTo, setMemberReplyTo] = useState<ChatReplyRef | null>(null)
  const [guestReplyTo, setGuestReplyTo] = useState<ChatReplyRef | null>(null)
  const [guestMode, setGuestMode] = useState<"faq" | "lead">("faq")
  const [guestLeadName, setGuestLeadName] = useState("")
  const [guestLeadMethod, setGuestLeadMethod] = useState<"wa" | "email">("wa")
  const [guestLeadContact, setGuestLeadContact] = useState("")
  const [guestLeadMessage, setGuestLeadMessage] = useState("")
  const lastScrolledRef = useRef(false)
  const prevAuthUserIdRef = useRef<string | null | undefined>(undefined)

  const pathname = usePathname()

  const mainNavLinks = [
    { href: "/", label: lang === "EN" ? "Home" : "Beranda" },
    { href: "/products", label: lang === "EN" ? "Products" : "Produk" },
    { href: "/about", label: lang === "EN" ? "About" : "Tentang" },
    { href: "/contact", label: lang === "EN" ? "Contact" : "Kontak" },
  ]

  useEffect(() => {
    setMobileNavOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!mobileNavOpen) return
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = prev
    }
  }, [mobileNavOpen])

  // Produk terpin & riwayat bubble guest disimpan di localStorage: jangan bawa ke sesi akun lain / setelah login.
  useEffect(() => {
    const current = user?.id ?? null
    if (prevAuthUserIdRef.current === undefined) {
      prevAuthUserIdRef.current = current
      return
    }
    if (prevAuthUserIdRef.current !== current) {
      resetChatPersistenceForIdentityChange()
      setChatMessages([{ from: "bot", text: chatOpeningMessage(lang), at: new Date().toISOString() }])
      setChatContext(null)
      prevAuthUserIdRef.current = current
    }
  }, [user?.id])

  useEffect(() => {
    const onLogout = () => {
      lastScrolledRef.current = false
      setScrolled(false)
      setOpenUser(false)
      setMobileNavOpen(false)
      setChatOpen(false)
    }
    window.addEventListener(AUTH_LOGOUT_EVENT, onLogout)
    return () => window.removeEventListener(AUTH_LOGOUT_EVENT, onLogout)
  }, [])

  // ================= SCROLL EFFECT =================
  useEffect(() => {
    let rafId = 0

    const updateScrolled = () => {
      const next = window.scrollY > 10
      if (next !== lastScrolledRef.current) {
        lastScrolledRef.current = next
        setScrolled(next)
      }
      rafId = 0
    }

    const handleScroll = () => {
      if (rafId) return
      rafId = window.requestAnimationFrame(updateScrolled)
    }

    // Initial sync for direct route navigation.
    updateScrolled()
    window.addEventListener("scroll", handleScroll, { passive: true })

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      window.removeEventListener("scroll", handleScroll)
    }
  }, [])

  const loadUnreadCounters = async (uid?: string) => {
    if (!uid) {
      setUnreadNotifCount(0)
      setChatUnreadCount(0)
      return
    }
    try {
      const [allUnread, chatUnread] = await Promise.all([
        pb.collection("account_notifications").getFullList<AccountNotification>({
          filter: `user_id = "${uid}" && is_read = false && title != "Balasan chat dari admin"`,
          fields: "id,title,type,is_read",
        }),
        pb.collection("account_notifications").getFullList<AccountNotification>({
          filter: `user_id = "${uid}" && is_read = false && title = "Balasan chat dari admin"`,
          fields: "id",
        }),
      ])
      setUnreadNotifCount(countUnreadNotificationsForDisplay(allUnread))
      setChatUnreadCount(chatUnread.length || 0)
    } catch {
      setUnreadNotifCount(0)
      setChatUnreadCount(0)
    }
  }

  useEffect(() => {
    void loadUnreadCounters(user?.id)
  }, [user?.id, pathname])

  useEffect(() => {
    const refreshBadges = () => void loadUnreadCounters(user?.id)
    window.addEventListener(ACCOUNT_NOTIFICATIONS_CHANGED_EVENT, refreshBadges)
    return () => window.removeEventListener(ACCOUNT_NOTIFICATIONS_CHANGED_EVENT, refreshBadges)
  }, [user?.id])

  useEffect(() => {
    if (!chatOpen || !user?.id) return
    void (async () => {
      try {
        await markChatReplyNotificationsRead(user.id)
        await loadUnreadCounters(user.id)
      } catch {
        // ignore
      }
    })()
  }, [chatOpen, user?.id])

  useEffect(() => {
    const sync = () => setChatContext(readChatProductContext())
    sync()
    window.addEventListener(CHAT_PRODUCT_CONTEXT_EVENT, sync)
    window.addEventListener("storage", sync)
    return () => {
      window.removeEventListener(CHAT_PRODUCT_CONTEXT_EVENT, sync)
      window.removeEventListener("storage", sync)
    }
  }, [])

  useEffect(() => {
    setChatContext(readChatProductContext())
  }, [pathname, chatOpen])

  useEffect(() => {
    if (!chatContext?.product_id) return
    const id = chatContext.product_id
    const title = chatContext.product_name || "Produk"
    setChatCardDrafts((prev) => {
      if (prev.some((p) => p.id === id)) return prev
      return [
        ...prev,
        {
          id,
          title,
          imageUrl: chatContext.product_image_url || "",
          price: chatContext.product_price,
        },
      ]
    })
  }, [chatContext?.product_id, chatContext?.product_name, chatContext?.product_image_url, chatContext?.product_price])

  useEffect(() => {
    if (!chatOpen) {
      setChatAttachHits([])
      setChatAttachSearch("")
      setShowChatAttachPanel(false)
      return
    }

    const q = chatAttachSearch.trim()
    if (q.length < 2) {
      setChatAttachHits([])
      setChatAttachLoading(false)
      return
    }

    setChatAttachLoading(true)
    let cancelled = false
    const tid = window.setTimeout(() => {
      void (async () => {
        const safe = escapePbString(q)
        try {
          const res = await pb.collection("products").getList<ChatAttachProductHit>(1, 8, {
            filter: `is_active = true && (name_id ~ "${safe}" || name_en ~ "${safe}")`,
            fields: "id,name_id,name_en,price,image",
            sort: "-created",
          })
          if (!cancelled) {
            setChatAttachHits(res.items || [])
          }
        } catch {
          if (!cancelled) setChatAttachHits([])
        } finally {
          if (!cancelled) setChatAttachLoading(false)
        }
      })()
    }, 400)

    return () => {
      cancelled = true
      window.clearTimeout(tid)
    }
  }, [chatAttachSearch, chatOpen])

  useEffect(() => {
    if (!chatOpen) return
    const prev = readChatProductContext()
    if (!prev?.product_id) return
    if (prev.product_image_url) return

    let cancelled = false
    void (async () => {
      const patch = await hydrateChatProductContextImage(prev.product_id)
      if (cancelled || !patch.product_image_url) return
      writeChatProductContext({
        product_id: prev.product_id,
        product_name: prev.product_name,
        product_link: prev.product_link,
        product_image_url: patch.product_image_url,
        product_price: prev.product_price ?? patch.product_price,
      })
    })()
    return () => {
      cancelled = true
    }
  }, [chatOpen])

  useEffect(() => {
    if (typeof window === "undefined" || user?.id) return
    try {
      const raw = window.localStorage.getItem(GUEST_CHAT_MESSAGES_KEY)
      if (!raw) return
      const parsed = JSON.parse(raw) as unknown
      if (Array.isArray(parsed) && parsed.length > 0) {
        const normalized = (parsed as Array<{ from?: unknown; text?: unknown; at?: unknown }>).map((m) => ({
          from: m?.from === "me" ? ("me" as const) : ("bot" as const),
          text: typeof m?.text === "string" ? m.text : "",
          at: typeof m?.at === "string" ? m.at : undefined,
        }))
        const filtered = normalized.filter((m) => m.text.trim().length > 0)
        if (filtered.length > 0 && filtered[0].from === "bot") {
          const openingEn = chatOpeningMessage("EN")
          const openingId = chatOpeningMessage("ID")
          if (filtered[0].text === openingEn || filtered[0].text === openingId) {
            filtered[0] = { ...filtered[0], text: chatOpeningMessage(lang) }
          }
        }
        setChatMessages(filtered)
      }
    } catch {
      // ignore parse error
    }
  }, [user?.id, lang])

  useEffect(() => {
    if (typeof window === "undefined" || user?.id) return
    try {
      window.localStorage.setItem(GUEST_CHAT_MESSAGES_KEY, JSON.stringify(chatMessages))
    } catch {
      // ignore storage issue
    }
  }, [chatMessages, user?.id])

  useEffect(() => {
    const open = () => setChatOpen(true)
    window.addEventListener(CHAT_OPEN_WIDGET_EVENT, open)
    return () => window.removeEventListener(CHAT_OPEN_WIDGET_EVENT, open)
  }, [])

  const loadUserChatHistory = async () => {
    if (!user?.id) return
    const auth = pocketBaseAuthorizationHeader()
    if (!auth) return
    try {
      const res = await fetch("/api/discussions/me", {
        headers: { Authorization: auth },
        cache: "no-store",
      })
      if (!res.ok) return
      const data = (await res.json()) as { items?: DiscussionChatRow[] }
      const rows = Array.isArray(data.items) ? data.items : []
      const rowsSorted = [...rows].sort(
        (a, b) => new Date(a.created || "").getTime() - new Date(b.created || "").getTime()
      )
      const mapped: ChatBubble[] = [{ from: "bot" as const, text: chatOpeningMessage(lang), at: new Date().toISOString() }]
      for (const row of rowsSorted || []) {
        if (row.message?.trim()) {
          mapped.push({ from: "me" as const, text: row.message.trim(), at: row.created || row.updated })
        }
        if (row.admin_reply?.trim()) {
          mapped.push({ from: "bot" as const, text: row.admin_reply.trim(), at: row.updated || row.created })
        }
      }
      setChatMessages(
        mapped.length ? mapped : [{ from: "bot", text: chatOpeningMessage(lang), at: new Date().toISOString() }]
      )
    } catch {
      // keep current chat state if loading history fails
    }
  }

  useEffect(() => {
    if (!chatOpen || !user?.id) return
    void loadUserChatHistory()
    const timer = window.setInterval(() => {
      void loadUserChatHistory()
    }, 10000)
    return () => window.clearInterval(timer)
  }, [chatOpen, user?.id])

  useEffect(() => {
    const allIds = new Set<string>()
    for (const msg of chatMessages) {
      for (const id of extractProductIdsFromText(msg.text || "")) allIds.add(id)
    }
    for (const c of chatCardDrafts) allIds.add(c.id)
    const missing = Array.from(allIds).filter((id) => !productCardMeta[id])
    if (missing.length === 0) return

    let cancelled = false
    void (async () => {
      const entries = await Promise.all(
        missing.map(async (id): Promise<ProductCardMeta | null> => {
          try {
            const product = await pb.collection("products").getOne<{
              id: string
              name_id?: string
              name_en?: string
              price?: number
              image?: string[]
            }>(id, {
              fields: "id,name_id,name_en,price,image",
            })
            let variantSummary = ""
            try {
              const variantRes = await pb.collection("product_variants").getList<{
                id: string
                name?: string
                value?: string
                stock?: number
              }>(1, 4, {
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
              price: Number(product.price) || 0,
              variantSummary,
            }
          } catch {
            return null
          }
        })
      )
      if (cancelled) return
      setProductCardMeta((prev) => {
        const next = { ...prev }
        for (const e of entries) {
          if (e) next[e.id] = e
        }
        return next
      })
    })()
    return () => {
      cancelled = true
    }
  }, [chatMessages, chatCardDrafts, productCardMeta])

  // ================= CART COUNT =================
  const cartCount = items.reduce((acc, i) => acc + i.quantity, 0)

  // ================= ACTIVE MENU =================
  const isActive = (path: string) => {
    if (path === "/") return pathname === "/"
    return pathname.startsWith(path)
  }

  const sendMemberChat = async () => {
    const text = chatInput.trim()
    if (!text && chatCardDrafts.length === 0) return
    const replyLine = memberReplyTo ? `↪ Balas: "${memberReplyTo.preview}"` : ""
    const cardLines = chatCardDrafts.map((p) => `Link produk: /products/${p.id}`)
    const finalMessage = [replyLine, text, ...cardLines].filter(Boolean).join("\n")
    const meText = [replyLine, text, ...chatCardDrafts.map((p) => `[Kartu produk] ${p.title}`)].filter(Boolean).join("\n")

    const now = new Date().toISOString()
    setChatMessages((prev) => [...prev, { from: "me", text: meText, at: now }])
    setChatInput("")
    setChatSending(true)
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: user?.id || "",
          user_name: user?.name || "Guest",
          product_id: "",
          product_name: "Diskusi Umum",
          product_link: "",
          product_image_url: "",
          message: finalMessage,
        }),
      })
      const result = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) throw new Error(result?.error || "Gagal kirim chat")

      setChatMessages((prev) => [
        ...prev,
        { from: "bot", text: "Pesan kamu sudah kami kirim ke admin.", at: new Date().toISOString() },
      ])
      if (user?.id) {
        void loadUserChatHistory()
      }
      setChatCardDrafts([])
      setMemberReplyTo(null)
    } catch (err) {
      const reason =
        err instanceof Error
          ? err.message
          : "Permintaan ditolak server. Cek schema/rules chat collection."
      setChatMessages((prev) => [
        ...prev,
        { from: "bot", text: `Gagal kirim. ${reason}`, at: new Date().toISOString() },
      ])
    } finally {
      setChatSending(false)
    }
  }

  const pickFaq = (q: string, a: string) => {
    setChatMessages((prev) => [
      ...prev,
      { from: "me", text: q, at: new Date().toISOString() },
      { from: "bot", text: a, at: new Date().toISOString() },
    ])
  }

  const submitGuestLead = async () => {
    const message = guestLeadMessage.trim()
    const contact = guestLeadContact.trim()
    if (!message) {
      alert(lang === "EN" ? "Please fill your question/request first." : "Isi dulu pertanyaan/kebutuhan kamu.")
      return
    }
    if (!contact) {
      alert(lang === "EN" ? "Please fill WhatsApp/email contact." : "Isi kontak WA/email agar admin bisa menghubungi.")
      return
    }
    setChatSending(true)
    try {
      const replyLine = guestReplyTo ? `↪ Balas: "${guestReplyTo.preview}"` : ""
      const cardLines = chatCardDrafts.map((p) => `Link produk: /products/${p.id}`)
      const finalMessage = [replyLine, message, ...cardLines].filter(Boolean).join("\n")
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: "",
          user_name: guestLeadName.trim() || "Guest",
          product_id: "",
          product_name: "Diskusi Umum",
          product_link: "",
          product_image_url: "",
          message: finalMessage,
          guest_mode: "lead",
          guest_contact_method: guestLeadMethod,
          guest_contact_value: contact,
          guest_topic: "outside_faq",
        }),
      })
      const result = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) throw new Error(result?.error || "Gagal kirim permintaan")
      setChatMessages((prev) => [
        ...prev,
        {
          from: "me",
          text: `${message}\nKontak ${guestLeadMethod.toUpperCase()}: ${contact}`,
          at: new Date().toISOString(),
        },
        {
          from: "bot",
          text:
            lang === "EN"
              ? "Thanks! We sent your request to admin. They will follow up to your provided contact."
              : "Terima kasih! Permintaan kamu sudah dikirim ke admin. Admin akan follow-up ke kontak yang kamu isi.",
          at: new Date().toISOString(),
        },
      ])
      setGuestLeadMessage("")
      setGuestLeadContact("")
      setChatCardDrafts([])
      setGuestReplyTo(null)
      setGuestMode("faq")
    } catch (err) {
      const reason = err instanceof Error ? err.message : "Gagal kirim."
      setChatMessages((prev) => [
        ...prev,
        { from: "bot", text: `Gagal kirim. ${reason}`, at: new Date().toISOString() },
      ])
    } finally {
      setChatSending(false)
    }
  }

  const pickChatAttachProduct = (hit: ChatAttachProductHit) => {
    const title =
      lang === "EN"
        ? hit.name_en || hit.name_id || "Produk"
        : hit.name_id || hit.name_en || "Produk"
    const thumb = hit.image?.[0] ? pbFile("products", hit.id, hit.image[0]) : ""
    setChatCardDrafts((prev) => {
      if (prev.some((p) => p.id === hit.id)) return prev
      return [
        ...prev,
        {
          id: hit.id,
          title,
          imageUrl: thumb,
          price: Number(hit.price) || 0,
          variantSummary: productCardMeta[hit.id]?.variantSummary || "",
        },
      ]
    })
    setChatAttachSearch("")
    setChatAttachHits([])
  }

  const renderMessageBubble = (msg: ChatBubble, idx: number) => {
    const ids = extractProductIdsFromText(msg.text || "")
    const cleanText = stripProductLinesFromText(msg.text || "")
    const timeLabel = (() => {
      const raw = msg.at || ""
      const d = new Date(raw)
      if (!Number.isFinite(d.getTime())) return ""
      return d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })
    })()
    return (
      <div
        key={`${msg.from}-${idx}`}
        className={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${msg.from === "me" ? "ml-auto bg-slate-900 text-white" : "bg-gray-100 text-gray-800"}`}
      >
        <div className="mb-1 flex items-center justify-between gap-2">
          <span
            className={`text-[11px] font-semibold ${
              msg.from === "me" ? "text-emerald-200/95" : "text-slate-500"
            }`}
          >
            {msg.from === "me" ? "Anda" : "CS"}
          </span>
        </div>
        <div className="mb-1 flex items-center justify-end">
          <button
            type="button"
            onClick={() => {
              const preview = (stripProductLinesFromText(msg.text || "") || msg.text || "-").replace(/\s+/g, " ").slice(0, 80)
              if (user) {
                setMemberReplyTo({ from: msg.from, preview })
              } else {
                setGuestMode("lead")
                setGuestReplyTo({ from: msg.from, preview })
              }
            }}
            className={`rounded p-1 ${msg.from === "me" ? "hover:bg-white/10" : "hover:bg-slate-200"}`}
            aria-label="Balas pesan"
            title="Balas pesan"
          >
            <CornerUpLeft className={`h-3.5 w-3.5 ${msg.from === "me" ? "text-white/80" : "text-slate-500"}`} />
          </button>
        </div>
        {cleanText ? <p className="whitespace-pre-wrap">{cleanText}</p> : null}
        {ids.length > 0 ? (
          <div className={`mt-2 space-y-1.5 ${msg.from === "me" ? "text-white" : "text-slate-900"}`}>
            {ids.map((id) => {
              const meta = productCardMeta[id]
              const title = meta?.title || `Produk ${id}`
              const imageUrl = meta?.imageUrl || ""
              return (
                <Link
                  key={`${msg.from}-${idx}-${id}`}
                  href={`/products/${id}`}
                  target="_blank"
                  rel="noreferrer"
                  className={`block rounded-lg border p-2 transition ${
                    msg.from === "me"
                      ? "border-white/20 bg-white/10 hover:bg-white/15"
                      : "border-slate-200 bg-white hover:bg-slate-50"
                  }`}
                >
                  <div className="flex gap-2">
                    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-md bg-slate-200">
                      {imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={imageUrl} alt="" className="h-full w-full object-cover" />
                      ) : null}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className={`line-clamp-2 text-[11px] font-semibold ${msg.from === "me" ? "text-white" : "text-slate-900"}`}>{title}</p>
                      {typeof meta?.price === "number" && meta.price > 0 ? (
                        <p className={`mt-0.5 text-[10px] ${msg.from === "me" ? "text-emerald-100" : "text-emerald-700"}`}>
                          Rp {meta.price.toLocaleString("id-ID")}
                        </p>
                      ) : null}
                      {meta?.variantSummary ? (
                        <p className={`mt-0.5 line-clamp-2 text-[10px] ${msg.from === "me" ? "text-white/80" : "text-slate-500"}`}>
                          Varian: {meta.variantSummary}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </Link>
              )
            })}
          </div>
        ) : null}
        {timeLabel ? (
          <p className={`mt-1 text-right text-[10px] ${msg.from === "me" ? "text-white/70" : "text-slate-500"}`}>
            {timeLabel}
          </p>
        ) : null}
      </div>
    )
  }

  if (pathname.startsWith("/admin")) return null

  return (
    <>
      {/* ================= NAVBAR ================= */}
      <div
        className={`fixed top-0 left-0 w-full z-[9999] transition-[background-color,backdrop-filter,box-shadow,border-color] duration-500 ease-out ${
          scrolled
            ? "border-b border-white/60 bg-white/30 shadow-[0_8px_32px_rgba(15,23,42,0.06)] backdrop-blur-2xl backdrop-saturate-150 supports-[backdrop-filter]:bg-white/20"
            : "border-b border-gray-200/50 bg-white/90 shadow-[0_1px_0_rgba(0,0,0,0.04)] backdrop-blur-md"
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">

          {/* ================= LOGO ================= */}
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-gray-300 bg-white text-gray-800 md:hidden"
              onClick={() => setMobileNavOpen(true)}
              aria-label={lang === "EN" ? "Open menu" : "Buka menu"}
            >
              <Menu className="h-5 w-5" />
            </button>
            <BrandMark href="/" variant="full" size="md" className="min-w-0" />
          </div>

          {/* ================= MENU ================= */}
          <div className="hidden md:flex gap-8 text-sm font-medium">

            {mainNavLinks.map((item) => (
              <Link key={item.href} href={item.href} className="group relative">

                <span
                  className={`transition ${
                    isActive(item.href)
                      ? "text-black"
                      : "text-gray-500 group-hover:text-black"
                  }`}
                >
                  {item.label}
                </span>

                <span
                  className={`absolute left-0 -bottom-1 h-[2px] bg-black transition-all duration-300 ${
                    isActive(item.href)
                      ? "w-full"
                      : "w-0 group-hover:w-full"
                  }`}
                />
              </Link>
            ))}

          </div>

          {/* ================= RIGHT ================= */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-4">

            {/* LANGUAGE */}
            <button
              onClick={() => setLang(lang === "EN" ? "ID" : "EN")}
              className="flex items-center gap-1 text-sm text-gray-600 transition hover:text-black"
              aria-label={lang === "EN" ? "Switch language" : "Ganti bahasa"}
            >
              <Globe size={16} /> <span className="hidden sm:inline">{lang}</span>
            </button>

            {/* ================= CART ================= */}
            {user ? (
              <Link href="/cart" className="relative cursor-pointer">
                <ShoppingCart size={20} />
                {cartCount > 0 && (
                  <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs px-1.5 rounded-full">
                    {cartCount}
                  </span>
                )}
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => (window.location.href = "/register")}
                className="relative cursor-pointer"
                aria-label={lang === "EN" ? "Register to use the cart" : "Daftar untuk menggunakan keranjang"}
              >
                <ShoppingCart size={20} />
              </button>
            )}

            {user ? (
              <Link
                href="/profile/notifications"
                className="relative cursor-pointer text-gray-700 transition hover:text-black"
                aria-label={lang === "EN" ? "Notifications" : "Notifikasi"}
              >
                <Bell size={20} strokeWidth={2} aria-hidden />
                {unreadNotifCount > 0 && (
                  <span className="absolute -top-2 -right-2 rounded-full bg-red-500 px-1.5 text-[10px] text-white">
                    {unreadNotifCount > 9 ? "9+" : unreadNotifCount}
                  </span>
                )}
              </Link>
            ) : null}

            <button
              type="button"
              onClick={() => setChatOpen((prev) => !prev)}
              className={`relative inline-flex h-10 w-10 items-center justify-center rounded-xl border transition ${
                chatOpen ? "border-gray-900 bg-gray-900 text-white" : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
              }`}
              aria-label="Chat admin"
            >
              <MessageCircle className="h-5 w-5" />
              {chatUnreadCount > 0 ? (
                <span className="absolute -top-2 -right-2 rounded-full bg-red-500 px-1.5 text-[10px] font-bold text-white">
                  {chatUnreadCount > 9 ? "9+" : chatUnreadCount}
                </span>
              ) : null}
            </button>

            {/* ================= USER ================= */}
            {user ? (
              <div
                className="relative"
                onMouseEnter={() => setOpenUser(true)}
                onMouseLeave={() => setOpenUser(false)}
              >

                {/* TRIGGER */}
                <div className="flex items-center gap-2 cursor-pointer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={
                      user.avatar
                        ? pbFile("users", user.id, user.avatar)
                        : `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name || "User")}`
                    }
                    className="w-8 h-8 rounded-full"
                    alt={user.name || "User"}
                  />
                  <span className="text-sm">{user.name}</span>
                </div>

                {/* DROPDOWN */}
                <div
                  className={`absolute right-0 mt-2 w-56 bg-white/90 backdrop-blur-xl shadow-xl rounded-xl p-3 transition-all duration-200 ${
                    openUser
                      ? "opacity-100 visible translate-y-0"
                      : "opacity-0 invisible -translate-y-2"
                  }`}
                >
                  <Link href="/profile" className="block rounded-lg px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 hover:text-black">
                    {lang === "EN" ? "Profile" : "Profil"}
                  </Link>

                  <Link href="/profile/orders" className="block rounded-lg px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 hover:text-black">
                    {lang === "EN" ? "My Orders" : "Pesanan Saya"}
                  </Link>

                  <Link href="/profile/wishlist" className="block rounded-lg px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 hover:text-black">
                    {lang === "EN" ? "Wishlist" : "Wishlist"}
                  </Link>

                  {String(user.role || "").toLowerCase() === "affiliate" ? (
                    <Link
                      href="/affiliate"
                      className="block rounded-lg px-3 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50"
                    >
                      {lang === "EN" ? "Affiliate dashboard" : "Dashboard Affiliate"}
                    </Link>
                  ) : null}

                  <div className="my-2 h-px bg-gray-200" />

                  <button
                    type="button"
                    onClick={() => {
                      setOpenUser(false)
                      setMobileNavOpen(false)
                      setChatOpen(false)
                      signOutToHome(router, setUser)
                    }}
                    className="block w-full rounded-lg px-3 py-2 text-left text-sm font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    {lang === "EN" ? "Logout" : "Keluar"}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <Link
                  href="/register"
                  onClick={() => setShowLogin(false)}
                  className="rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-900 transition hover:bg-gray-50 sm:px-3 sm:py-2 sm:text-sm"
                >
                  {lang === "EN" ? "Register" : "Daftar"}
                </Link>
                <button
                  type="button"
                  onClick={() => setShowLogin(true)}
                  className="rounded-lg bg-gray-900 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-black sm:px-3 sm:py-2 sm:text-sm"
                >
                  {lang === "EN" ? "Sign in" : "Masuk"}
                </button>
              </div>
            )}

          </div>
        </div>
      </div>

      {mobileNavOpen ? (
        <div className="fixed inset-0 z-[10001] md:hidden" role="dialog" aria-modal="true">
          <button
            type="button"
            className="absolute inset-0 bg-black/45"
            aria-label={lang === "EN" ? "Close menu" : "Tutup menu"}
            onClick={() => setMobileNavOpen(false)}
          />
          <nav className="absolute left-0 top-0 flex h-full w-[min(88vw,320px)] flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-4 py-4 pt-[max(1rem,env(safe-area-inset-top))]">
              <BrandMark href="/" variant="full" size="sm" />
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-gray-600 hover:bg-gray-100"
                aria-label={lang === "EN" ? "Close" : "Tutup"}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex flex-1 flex-col gap-1 overflow-y-auto p-3">
              {mainNavLinks.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileNavOpen(false)}
                  className={`rounded-xl px-4 py-3 text-base font-medium ${
                    isActive(item.href) ? "bg-gray-900 text-white" : "text-gray-800 hover:bg-gray-50"
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </div>
            <div className="border-t border-gray-100 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={() => {
                  setLang(lang === "EN" ? "ID" : "EN")
                }}
                className="mb-2 flex w-full items-center justify-center gap-2 rounded-xl border border-gray-200 py-3 text-sm font-medium"
              >
                <Globe className="h-4 w-4" />
                {lang === "EN" ? "Bahasa Indonesia" : "English"}
              </button>
              {!user ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileNavOpen(false)
                    setShowLogin(true)
                  }}
                  className="w-full rounded-xl bg-gray-900 py-3 text-sm font-semibold text-white"
                >
                  {lang === "EN" ? "Sign in" : "Masuk"}
                </button>
              ) : null}
            </div>
          </nav>
        </div>
      ) : null}

      {chatOpen && (
        <div className="fixed inset-x-4 bottom-4 top-auto z-[10000] flex h-[min(580px,calc(100dvh-5rem))] w-auto max-w-[340px] flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl sm:inset-x-auto sm:right-6 sm:top-24 sm:h-[min(580px,calc(100vh-6rem))] sm:w-[340px]">
          <div className="shrink-0">
            <div className="flex items-center justify-between bg-slate-950 px-4 py-3 text-white">
              <div>
                <p className="text-sm font-semibold">
                  {lang === "EN" ? "Chat with Us" : "Tanya kami"}
                </p>
                <p className="text-[11px] leading-snug text-emerald-200/90">
                  {lang === "EN"
                    ? "General questions OK · attach product optional"
                    : "Diskusi bebas · lampirkan produk bila perlu"}
                </p>
                <p className="mt-0.5 text-[10px] text-slate-400">
                  {lang === "EN" ? "Online" : "Siap melayani"}
                </p>
              </div>
              <button type="button" onClick={() => setChatOpen(false)} className="rounded-md p-1 hover:bg-white/10">
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Satu kolom scroll + composer shrink-0: hindari footer ketik hilang saat konten atas memanjang (produk + hasil cari). */}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="border-b border-gray-100 bg-emerald-50/90 px-3 py-2.5">
            <p className="text-[11px] font-semibold text-emerald-950">
              {lang === "EN"
                ? "Attach product cards inside message"
                : "Lampirkan kartu produk di dalam pesan"}
            </p>
            <p className="mt-1 text-[11px] leading-snug text-emerald-900/90">
              {lang === "EN"
                ? "No fixed product at top. You can attach multiple product cards before sending."
                : "Tidak ada produk tetap di atas. Kamu bisa lampirkan beberapa kartu produk sebelum kirim pesan."}
            </p>
          </div>

          <div className="border-b border-gray-100 bg-gray-50 px-3 py-2 shrink-0">
            <p className="text-[10px] leading-snug text-gray-600">
              {user
                ? lang === "EN"
                  ? "History here is synced to your account only (same rules as Profile → Diskusi)."
                  : "Riwayat di sini dikaitkan dengan akun kamu sendiri dan Profil → Diskusi — tidak bergabung dengan chat pengguna lain."
                : lang === "EN"
                  ? "Guest mode: use FAQ first. For custom questions, leave WA/email so admin can follow up directly."
                  : "Mode tamu: pakai FAQ dulu. Untuk pertanyaan di luar FAQ, tinggalkan WA/email agar admin follow-up langsung."}
            </p>
          </div>

          <div className="space-y-2 px-3 py-3 pb-4">
            {chatMessages.map((msg, idx) => renderMessageBubble(msg, idx))}

            {!user ? (
              <div className="mt-2 rounded-xl border border-emerald-100 bg-emerald-50 p-2.5">
                <p className="text-[11px] font-semibold text-emerald-900">
                  {lang === "EN" ? "Quick Questions" : "Pertanyaan Umum"}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {guestFaq(lang).map((item) => (
                    <button
                      key={item.q}
                      type="button"
                      onClick={() => pickFaq(item.q, item.a)}
                      className="rounded-full border border-emerald-200 bg-white px-2.5 py-1 text-[11px] font-medium text-emerald-900 hover:bg-emerald-100"
                    >
                      {item.q}
                    </button>
                  ))}
                </div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <p className="text-[10px] text-emerald-900/90">
                    {lang === "EN"
                      ? "Need detailed/custom answer?"
                      : "Butuh jawaban lebih detail/custom?"}
                  </p>
                  <button
                    type="button"
                    onClick={() => setGuestMode((prev) => (prev === "faq" ? "lead" : "faq"))}
                    className="rounded-full bg-emerald-700 px-3 py-1 text-[11px] font-semibold text-white hover:bg-emerald-800"
                  >
                    {guestMode === "lead"
                      ? (lang === "EN" ? "Back to FAQ" : "Kembali ke FAQ")
                      : (lang === "EN" ? "Other question" : "Pertanyaan lain")}
                  </button>
                </div>
              </div>
            ) : null}
          </div>
          </div>

          {user ? (
            <div className="shrink-0 space-y-2 border-t border-gray-100 bg-white p-3">
              {memberReplyTo ? (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1.5">
                  <p className="line-clamp-1 text-[11px] text-emerald-900">
                    Membalas {memberReplyTo.from === "me" ? "pesan Anda" : "admin"}: {memberReplyTo.preview}
                  </p>
                  <button
                    type="button"
                    onClick={() => setMemberReplyTo(null)}
                    className="text-[10px] font-semibold text-rose-600 hover:underline"
                  >
                    Batal
                  </button>
                </div>
              ) : null}
              {(showChatAttachPanel || chatCardDrafts.length > 0) ? (
                <div className="rounded-lg border border-gray-100 bg-gray-50/80 p-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
                    <input
                      type="search"
                      value={chatAttachSearch}
                      onChange={(e) => setChatAttachSearch(e.target.value)}
                      placeholder={lang === "EN" ? "Find product card..." : "Cari kartu produk..."}
                      className="h-9 w-full rounded-lg border border-gray-200 bg-white py-2 pl-8 pr-2 text-xs outline-none placeholder:text-gray-400 focus:border-slate-400"
                      autoComplete="off"
                    />
                  </div>
                  {chatAttachHits.length > 0 ? (
                    <ul className="mt-2 max-h-[104px] space-y-1 overflow-y-auto rounded-lg border border-gray-100 bg-gray-50/80 p-1">
                      {chatAttachHits.map((item) => {
                        const line = lang === "EN" ? item.name_en || item.name_id || item.id : item.name_id || item.name_en || item.id
                        const mini = item.image?.[0] ? pbFile("products", item.id, item.image[0]) : ""
                        return (
                          <li key={item.id}>
                            <button
                              type="button"
                              onClick={() => pickChatAttachProduct(item)}
                              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition hover:bg-white"
                            >
                              <span className="h-10 w-10 shrink-0 overflow-hidden rounded-md bg-gray-200">
                                {mini ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img src={mini} alt="" className="h-full w-full object-cover" />
                                ) : null}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="line-clamp-2 text-[11px] font-medium text-gray-900">{line}</span>
                                <span className="block text-[10px] font-semibold text-red-700">
                                  Rp {(Number(item.price) || 0).toLocaleString("id-ID")}
                                </span>
                              </span>
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  ) : chatAttachSearch.trim().length >= 2 && !chatAttachLoading ? (
                    <p className="mt-1 text-[10px] text-gray-500">{lang === "EN" ? "No matches." : "Tidak ada hasil."}</p>
                  ) : null}
                  {chatCardDrafts.length > 0 ? (
                    <div className="mt-2 space-y-1 rounded-lg border border-emerald-100 bg-emerald-50 p-2">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-900">
                        {lang === "EN" ? "Card to send" : "Kartu yang akan dikirim"}
                      </p>
                      {chatCardDrafts.map((card) => (
                        <div key={card.id} className="flex items-center justify-between gap-2 rounded-md bg-white px-2 py-1.5">
                          <span className="min-w-0 flex-1">
                            <span className="line-clamp-1 text-[11px] font-medium text-slate-800">{card.title}</span>
                            {(card.variantSummary || productCardMeta[card.id]?.variantSummary) ? (
                              <span className="mt-0.5 block line-clamp-2 text-[10px] text-slate-500">
                                Varian: {card.variantSummary || productCardMeta[card.id]?.variantSummary}
                              </span>
                            ) : null}
                          </span>
                          <button
                            type="button"
                            onClick={() => setChatCardDrafts((prev) => prev.filter((p) => p.id !== card.id))}
                            className="text-[10px] font-semibold text-rose-600 hover:underline"
                          >
                            Hapus
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
              <div className="flex items-center gap-2">
                <input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder={lang === "EN" ? "Write your message..." : "Tulis pesan kamu..."}
                  className="h-10 min-w-0 flex-1 rounded-xl border border-gray-200 px-3 text-sm outline-none focus:border-gray-400"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault()
                      void sendMemberChat()
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowChatAttachPanel((v) => !v)}
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                  title="Lampirkan produk"
                >
                  <Paperclip className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => void sendMemberChat()}
                  disabled={chatSending}
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white hover:bg-black disabled:opacity-70"
                  title="Kirim pesan"
                >
                  <SendHorizontal className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : guestMode === "lead" ? (
            <div className="shrink-0 space-y-2 border-t border-gray-100 bg-white p-3">
              {guestReplyTo ? (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1.5">
                  <p className="line-clamp-1 text-[11px] text-emerald-900">
                    Membalas {guestReplyTo.from === "me" ? "pesan Anda" : "admin"}: {guestReplyTo.preview}
                  </p>
                  <button
                    type="button"
                    onClick={() => setGuestReplyTo(null)}
                    className="text-[10px] font-semibold text-rose-600 hover:underline"
                  >
                    Batal
                  </button>
                </div>
              ) : null}
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
                <input
                  type="search"
                  value={chatAttachSearch}
                  onChange={(e) => setChatAttachSearch(e.target.value)}
                  placeholder={lang === "EN" ? "Find product card..." : "Cari kartu produk..."}
                  className="h-9 w-full rounded-lg border border-gray-200 bg-gray-50 py-2 pl-8 pr-2 text-xs outline-none placeholder:text-gray-400 focus:border-slate-400 focus:bg-white"
                  autoComplete="off"
                />
              </div>
              {chatAttachHits.length > 0 ? (
                <ul className="max-h-[104px] space-y-1 overflow-y-auto rounded-lg border border-gray-100 bg-gray-50/80 p-1">
                  {chatAttachHits.map((item) => {
                    const line = lang === "EN" ? item.name_en || item.name_id || item.id : item.name_id || item.name_en || item.id
                    const mini = item.image?.[0] ? pbFile("products", item.id, item.image[0]) : ""
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => pickChatAttachProduct(item)}
                          className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition hover:bg-white"
                        >
                          <span className="h-10 w-10 shrink-0 overflow-hidden rounded-md bg-gray-200">
                            {mini ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={mini} alt="" className="h-full w-full object-cover" />
                            ) : null}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="line-clamp-2 text-[11px] font-medium text-gray-900">{line}</span>
                            <span className="block text-[10px] font-semibold text-red-700">
                              Rp {(Number(item.price) || 0).toLocaleString("id-ID")}
                            </span>
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              ) : chatAttachSearch.trim().length >= 2 && !chatAttachLoading ? (
                <p className="text-[10px] text-gray-500">{lang === "EN" ? "No matches." : "Tidak ada hasil."}</p>
              ) : null}
              {chatCardDrafts.length > 0 ? (
                <div className="space-y-1 rounded-lg border border-emerald-100 bg-emerald-50 p-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-900">
                    {lang === "EN" ? "Card to send" : "Kartu yang akan dikirim"}
                  </p>
                  {chatCardDrafts.map((card) => (
                    <div key={card.id} className="flex items-center justify-between gap-2 rounded-md bg-white px-2 py-1.5">
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-1 text-[11px] font-medium text-slate-800">{card.title}</span>
                        {(card.variantSummary || productCardMeta[card.id]?.variantSummary) ? (
                          <span className="mt-0.5 block line-clamp-2 text-[10px] text-slate-500">
                            Varian: {card.variantSummary || productCardMeta[card.id]?.variantSummary}
                          </span>
                        ) : null}
                      </span>
                      <button
                        type="button"
                        onClick={() => setChatCardDrafts((prev) => prev.filter((p) => p.id !== card.id))}
                        className="text-[10px] font-semibold text-rose-600 hover:underline"
                      >
                        Hapus
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
              <input
                value={guestLeadName}
                onChange={(e) => setGuestLeadName(e.target.value)}
                placeholder={lang === "EN" ? "Your name (optional)" : "Nama kamu (opsional)"}
                className="h-9 w-full rounded-lg border border-gray-200 px-3 text-xs outline-none focus:border-emerald-500"
              />
              <div className="flex gap-2">
                <select
                  value={guestLeadMethod}
                  onChange={(e) => setGuestLeadMethod(e.target.value === "email" ? "email" : "wa")}
                  className="h-9 w-28 rounded-lg border border-gray-200 bg-white px-2 text-xs outline-none focus:border-emerald-500"
                >
                  <option value="wa">WhatsApp</option>
                  <option value="email">Email</option>
                </select>
                <input
                  value={guestLeadContact}
                  onChange={(e) => setGuestLeadContact(e.target.value)}
                  placeholder={guestLeadMethod === "wa" ? "08xxx / +62xxx" : "nama@email.com"}
                  className="h-9 min-w-0 flex-1 rounded-lg border border-gray-200 px-3 text-xs outline-none focus:border-emerald-500"
                />
              </div>
              <textarea
                value={guestLeadMessage}
                onChange={(e) => setGuestLeadMessage(e.target.value)}
                rows={3}
                placeholder={
                  lang === "EN"
                    ? "Write detail request/question for admin..."
                    : "Tulis detail pertanyaan/kebutuhan kamu..."
                }
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-xs outline-none focus:border-emerald-500"
              />
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowLogin(true)}
                  className="text-[11px] font-semibold text-slate-600 underline-offset-2 hover:underline"
                >
                  {lang === "EN" ? "Have account? Login for full chat" : "Sudah punya akun? Login untuk chat penuh"}
                </button>
                <button
                  type="button"
                  onClick={() => void submitGuestLead()}
                  disabled={chatSending}
                  className="inline-flex items-center rounded-lg bg-emerald-700 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-800 disabled:opacity-70"
                >
                  {chatSending ? (lang === "EN" ? "Sending..." : "Mengirim...") : (lang === "EN" ? "Send to admin" : "Kirim ke admin")}
                </button>
              </div>
            </div>
          ) : (
            <div className="shrink-0 border-t border-gray-100 bg-white p-3">
              <button
                type="button"
                onClick={() => setShowLogin(true)}
                className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-gray-50"
              >
                {lang === "EN"
                  ? "Login to use full chat and save history"
                  : "Login untuk chat penuh dan simpan riwayat"}
              </button>
            </div>
          )}
        </div>
      )}
    </>
  )
}