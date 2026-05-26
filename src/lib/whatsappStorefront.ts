"use client"

import { pb } from "@/lib/pocketbase"
import { pbFile } from "@/lib/pbImage"

export type WhatsAppProductContext = {
  product_id: string
  product_name: string
  product_link: string
  product_image_url?: string
  product_price?: number
}

let cachedPhone: string | null = null
let cacheAt = 0
const CACHE_MS = 5 * 60 * 1000
const CHAT_PRODUCT_CONTEXT_KEY = "whatsapp_product_context_v1"

export function normalizeWhatsAppPhone(raw: string): string {
  const digits = String(raw || "").replace(/\D/g, "")
  if (!digits) return ""
  if (digits.startsWith("0")) return `62${digits.slice(1)}`
  if (digits.startsWith("62")) return digits
  return digits
}

export function buildWhatsAppUrl(phone: string, text?: string): string {
  const n = normalizeWhatsAppPhone(phone)
  if (!n) return ""
  const base = `https://wa.me/${n}`
  const t = (text || "").trim()
  return t ? `${base}?text=${encodeURIComponent(t)}` : base
}

export async function fetchStoreWhatsAppPhone(): Promise<string> {
  if (cachedPhone && Date.now() - cacheAt < CACHE_MS) return cachedPhone
  try {
    const res = await fetch("/api/store-profile", { cache: "no-store" })
    if (!res.ok) return ""
    const data = (await res.json()) as { social_whatsapp?: string }
    const phone = normalizeWhatsAppPhone(String(data.social_whatsapp || ""))
    cachedPhone = phone
    cacheAt = Date.now()
    return phone
  } catch {
    return ""
  }
}

function productPrefillText(ctx: WhatsAppProductContext, lang: string): string {
  const name = ctx.product_name || "Produk"
  const link =
    ctx.product_link.startsWith("http") || ctx.product_link.startsWith("/")
      ? ctx.product_link.startsWith("/")
        ? `${typeof window !== "undefined" ? window.location.origin : ""}${ctx.product_link}`
        : ctx.product_link
      : `${typeof window !== "undefined" ? window.location.origin : ""}/products/${ctx.product_id}`
  const price =
    typeof ctx.product_price === "number" && !Number.isNaN(ctx.product_price)
      ? `\nHarga: Rp ${ctx.product_price.toLocaleString("id-ID")}`
      : ""
  if (lang === "EN") {
    return `Hello, I have a question about:\n${name}\n${link}${price}`
  }
  return `Halo, saya ingin tanya tentang:\n${name}\n${link}${price}`
}

/** Buka WhatsApp toko (pelanggan chat lewat aplikasi WA mereka). */
export async function openWhatsAppChat(opts?: {
  product?: Partial<WhatsAppProductContext> & { product_id?: string; product_name?: string }
  lang?: string
  extraText?: string
}) {
  if (typeof window === "undefined") return
  const phone = await fetchStoreWhatsAppPhone()
  if (!phone) {
    window.alert("Nomor WhatsApp toko belum diatur di Admin → Pengaturan.")
    return
  }
  const lang = opts?.lang === "EN" ? "EN" : "ID"
  let text = (opts?.extraText || "").trim()
  const p = opts?.product
  if (p?.product_id) {
    const ctx: WhatsAppProductContext = {
      product_id: p.product_id,
      product_name: p.product_name || "Produk",
      product_link: p.product_link || `/products/${p.product_id}`,
      product_image_url: p.product_image_url,
      product_price: p.product_price,
    }
    text = [productPrefillText(ctx, lang), text].filter(Boolean).join("\n\n")
  }
  if (!text) {
    text =
      lang === "EN"
        ? "Hello, I have a question for SERBADIGITAL."
        : "Halo, saya ingin bertanya ke SERBADIGITAL."
  }
  const url = buildWhatsAppUrl(phone, text)
  if (url) window.open(url, "_blank", "noopener,noreferrer")
}

/** @deprecated Widget chat web dihapus — alias ke WhatsApp. */
export function openChatWidget() {
  void openWhatsAppChat()
}

/** Simpan konteks produk (mis. untuk prefilled chat) — tidak membuka WhatsApp. */
export function writeChatProductContext(payload: {
  product_id: string
  product_link: string
  product_name: string
  product_image_url?: string
  product_price?: number
}) {
  if (typeof window === "undefined") return
  try {
    sessionStorage.setItem(
      CHAT_PRODUCT_CONTEXT_KEY,
      JSON.stringify({
        product_id: payload.product_id,
        product_name: payload.product_name,
        product_link: payload.product_link.startsWith("/")
          ? payload.product_link
          : `/${payload.product_link}`,
        product_image_url: payload.product_image_url,
        product_price: payload.product_price,
      }),
    )
  } catch {
    /* ignore */
  }
}

/** Buka WhatsApp dengan prefilled teks produk — hanya saat pengguna mengetuk tombol. */
export function askWhatsAppAboutProduct(
  payload: {
    product_id: string
    product_link: string
    product_name: string
    product_image_url?: string
    product_price?: number
  },
  lang?: string,
) {
  writeChatProductContext(payload)
  void openWhatsAppChat({
    lang,
    product: {
      product_id: payload.product_id,
      product_name: payload.product_name,
      product_link: payload.product_link.startsWith("/")
        ? payload.product_link
        : `/${payload.product_link}`,
      product_image_url: payload.product_image_url,
      product_price: payload.product_price,
    },
  })
}

export async function hydrateChatProductContextImage(productId: string): Promise<{
  product_image_url?: string
  product_price?: number
}> {
  try {
    const row = await pb.collection("products").getOne<{ image?: string[]; price?: number }>(productId, {
      fields: "image,price",
    })
    const first = Array.isArray(row.image) ? row.image.find((f) => typeof f === "string" && f) : ""
    return {
      product_image_url: first ? pbFile("products", productId, first) : "",
      product_price: Number(row.price) || 0,
    }
  } catch {
    return {}
  }
}
