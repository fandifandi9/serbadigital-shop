"use client"

import { pbFile } from "@/lib/pbImage"
import { pb } from "@/lib/pocketbase"

export type ChatProductContextPayload = {
  product_id: string
  product_name: string
  product_link: string
  product_image_url: string
  product_price?: number
}

export const CHAT_PRODUCT_STORAGE_KEY = "chat_product_context"
export const CHAT_PRODUCT_CONTEXT_EVENT = "serbadigital:chat-product-context"
export const GUEST_CHAT_MESSAGES_KEY = "guest_chat_messages"

/** Hapus produk yang tertaut chat + pesan guest di browser (guna: ganti tamu ⇄ login, ganti akun). */
export function resetChatPersistenceForIdentityChange() {
  if (typeof window === "undefined") return
  window.localStorage.removeItem(CHAT_PRODUCT_STORAGE_KEY)
  window.localStorage.removeItem(GUEST_CHAT_MESSAGES_KEY)
  window.dispatchEvent(new Event(CHAT_PRODUCT_CONTEXT_EVENT))
}

/** Navbar mendengarkan event ini untuk membuka popup chat. */
export const CHAT_OPEN_WIDGET_EVENT = "serbadigital:open-chat-widget"

export function openChatWidget() {
  if (typeof window === "undefined") return
  window.dispatchEvent(new Event(CHAT_OPEN_WIDGET_EVENT))
}

function normalizeImageUrl(url?: string): string {
  const u = (url || "").trim()
  if (!u) return ""
  if (u.startsWith("http://") || u.startsWith("https://") || u.startsWith("data:")) return u
  if (typeof window !== "undefined" && u.startsWith("/")) return `${window.location.origin}${u}`
  return u
}

export function writeChatProductContext(
  payload: Partial<Pick<ChatProductContextPayload, "product_image_url" | "product_price">> & {
    product_id: string
    product_link: string
    product_name: string
  }
) {
  if (typeof window === "undefined") return
  const link = payload.product_link.startsWith("/") ? payload.product_link : `/${payload.product_link}`
  const next: ChatProductContextPayload = {
    product_id: payload.product_id,
    product_name: payload.product_name,
    product_link: link,
    product_image_url: normalizeImageUrl(payload.product_image_url),
    product_price:
      typeof payload.product_price === "number" && !Number.isNaN(payload.product_price)
        ? payload.product_price
        : undefined,
  }
  window.localStorage.setItem(CHAT_PRODUCT_STORAGE_KEY, JSON.stringify(next))
  window.dispatchEvent(new Event(CHAT_PRODUCT_CONTEXT_EVENT))
}

export function readChatProductContext(): ChatProductContextPayload | null {
  if (typeof window === "undefined") return null
  try {
    const raw = window.localStorage.getItem(CHAT_PRODUCT_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<ChatProductContextPayload>
    if (!parsed?.product_id || typeof parsed.product_id !== "string") return null
    const priceRaw = parsed.product_price
    const product_price =
      typeof priceRaw === "number" && !Number.isNaN(priceRaw)
        ? priceRaw
        : typeof priceRaw === "string"
          ? Number(priceRaw)
          : undefined
    return {
      product_id: parsed.product_id,
      product_name: parsed.product_name || "Produk",
      product_link: parsed.product_link?.startsWith("/") ? parsed.product_link : `/products/${parsed.product_id}`,
      product_image_url: normalizeImageUrl(parsed.product_image_url),
      product_price: product_price !== undefined && !Number.isNaN(product_price) ? product_price : undefined,
    }
  } catch {
    return null
  }
}

/** Isi thumbnail + harga dari PB jika konteks ada product_id tapi tidak ada URL gambar. */
export async function hydrateChatProductContextImage(productId: string): Promise<
  Partial<Pick<ChatProductContextPayload, "product_image_url" | "product_price">>
> {
  try {
    const row = await pb.collection("products").getOne<{ image?: string[]; price?: number }>(productId, {
      fields: "image,price",
    })
    const first = Array.isArray(row.image) ? row.image.find((f) => typeof f === "string" && f) : ""
    const product_image_url = first ? pbFile("products", productId, first) : ""
    return {
      product_image_url,
      product_price: Number(row.price) || 0,
    }
  } catch {
    return {}
  }
}
