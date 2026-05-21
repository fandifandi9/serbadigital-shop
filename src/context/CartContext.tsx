"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import type { ReactNode } from "react"
import { pb } from "@/lib/pocketbase"
import { storefrontUserIdFromRecord } from "@/lib/authRoles"
import {
  applyStockLimitsToCartItems,
  buildCartItemId,
  cartAddBlockedMessage,
  cartLineStockKey,
  cartMaxStockMessage,
  cartStockToastMessage,
  clampQuantityToStock,
  dispatchCartStockToast,
  fetchStockLimits,
  type CartStockAdjustment,
} from "@/lib/cartStock"

type CartItem = {
  id: string
  product_id: string
  variant_id?: string
  name: string
  sku?: string
  brand?: string
  price: number
  compare_price?: number
  image?: string
  image_collection?: "products" | "product_variants"
  image_record_id?: string
  weight: number
  quantity: number
  selected: boolean
}

type CartItemInput = Omit<CartItem, "selected"> & {
  selected?: boolean
}

type CartType = {
  items: CartItem[]
  /** Stok terbaru per baris (key: product_id::variant_id atau product_id). */
  stockLimits: Record<string, number>
  stockSyncing: boolean
  refreshCartStock: () => Promise<CartItem[]>
  getMaxQty: (item: Pick<CartItem, "product_id" | "variant_id">) => number | null
  addToCart: (item: CartItemInput) => Promise<boolean>
  setItemQty: (id: string, qty: number) => void
  updateQty: (id: string, qty: number) => void
  toggleItem: (id: string) => void
  toggleAll: () => void
  setAllSelected: (selected: boolean) => void
  removeItem: (id: string) => void
  removeSelected: () => void
  clearCart: () => void
}

const CartContext = createContext<CartType | null>(null)

const STORAGE_KEY_GUEST = "cart_guest_v1"
const storageKeyUser = (userId: string) => `cart_user_${userId}_v1`

const getStorageKey = (userId: string | null) => (userId ? storageKeyUser(userId) : STORAGE_KEY_GUEST)

// PocketBase collection name to store cart server-side.
// You need to create this collection in PB admin:
// - name: carts
// - fields: user_id (text), items (json or text)
const CARTS_COLLECTION = "carts"

type CartRecord = {
  id: string
  user_id: string
  items: unknown
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value)

const safeParseItems = (value: string | null): CartItem[] => {
  if (!value) return []
  try {
    const parsed = JSON.parse(value) as unknown
    if (!Array.isArray(parsed)) return []

    return parsed
      .filter(isRecord)
      .map((raw) => {
        const item: CartItem = {
          id: String(raw.id || ""),
          product_id: String(raw.product_id || raw.id || ""),
          variant_id: raw.variant_id ? String(raw.variant_id) : undefined,
          name: String(raw.name || ""),
          sku: raw.sku ? String(raw.sku) : undefined,
          brand: raw.brand ? String(raw.brand) : undefined,
          price: Number(raw.price) || 0,
          compare_price:
            raw.compare_price !== undefined
              ? Number(raw.compare_price) || 0
              : undefined,
          image: raw.image ? String(raw.image) : undefined,
          image_collection:
            raw.image_collection === "product_variants" ? "product_variants" : "products",
          image_record_id: raw.image_record_id ? String(raw.image_record_id) : undefined,
          weight: Number(raw.weight) || 0,
          quantity: Math.max(1, Number(raw.quantity) || 1),
          selected: raw.selected !== undefined ? Boolean(raw.selected) : true,
        }
        return item
      })
      .filter((x) => x.id && x.name && x.product_id)
  } catch {
    return []
  }
}

const parseItemsFromUnknown = (value: unknown): CartItem[] => {
  if (typeof value === "string") return safeParseItems(value)
  if (Array.isArray(value)) {
    try {
      return safeParseItems(JSON.stringify(value))
    } catch {
      return []
    }
  }
  if (value && typeof value === "object") {
    try {
      return safeParseItems(JSON.stringify(value))
    } catch {
      return []
    }
  }
  return []
}

const mergeItems = (a: CartItem[], b: CartItem[]) => {
  const map = new Map<string, CartItem>()

  for (const item of a) map.set(item.id, item)
  for (const item of b) {
    const existing = map.get(item.id)
    if (!existing) {
      map.set(item.id, item)
      continue
    }

    map.set(item.id, {
      ...existing,
      quantity: existing.quantity + item.quantity,
      selected: existing.selected || item.selected,
    })
  }

  return Array.from(map.values())
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [userId, setUserId] = useState<string | null>(
    storefrontUserIdFromRecord(pb.authStore.record as { id?: string; role?: string })
  )

  const cartRecordIdRef = useRef<string | null>(null)
  const hasLoadedRemoteRef = useRef(false)

  // Prevent hydration mismatch: first render should be identical on server and client.
  // We load/persist cart only after the app has mounted.
  const [mounted, setMounted] = useState(false)

  const [items, setItems] = useState<CartItem[]>([])
  const [stockLimits, setStockLimits] = useState<Record<string, number>>({})
  const [stockSyncing, setStockSyncing] = useState(false)
  const itemsRef = useRef<CartItem[]>([])
  const stockSyncingRef = useRef(false)

  const key = useMemo(() => getStorageKey(userId), [userId])

  itemsRef.current = items

  const notifyStockAdjustments = (adjustments: CartStockAdjustment[], lang: "EN" | "ID" = "ID") => {
    const msg = cartStockToastMessage(adjustments, lang)
    if (msg) dispatchCartStockToast(msg)
  }

  const refreshCartStock = useCallback(async (): Promise<CartItem[]> => {
    if (stockSyncingRef.current) return itemsRef.current
    const current = itemsRef.current
    if (!current.length) {
      setStockLimits({})
      return []
    }

    stockSyncingRef.current = true
    setStockSyncing(true)
    try {
      const lines = current.map((i) => ({
        product_id: i.product_id,
        variant_id: i.variant_id,
        name: i.name,
        quantity: i.quantity,
      }))
      const limits = await fetchStockLimits(lines)
      setStockLimits(limits)
      const { items: clamped, adjustments } = applyStockLimitsToCartItems(current, limits)
      if (adjustments.length) {
        setItems(clamped)
        itemsRef.current = clamped
        notifyStockAdjustments(adjustments)
      }
      return adjustments.length ? clamped : current
    } catch (err) {
      console.warn("REFRESH CART STOCK FAILED:", err)
      return current
    } finally {
      stockSyncingRef.current = false
      setStockSyncing(false)
    }
  }, [])

  const getMaxQty = (item: Pick<CartItem, "product_id" | "variant_id">): number | null => {
    const key = cartLineStockKey(item.product_id, item.variant_id)
    if (stockLimits[key] === undefined) return null
    return Math.max(0, stockLimits[key])
  }

  // Muat keranjang sebelum paint berikutnya (microtask), bukan setTimeout(0) satu frame — kurangi kedip; setState lewat callback untuk eslint.
  useLayoutEffect(() => {
    queueMicrotask(() => {
      setMounted(true)
      const uid = storefrontUserIdFromRecord(pb.authStore.record as { id?: string; role?: string })
      setItems(safeParseItems(window.localStorage.getItem(getStorageKey(uid))))
    })
  }, [])

  const loadRemoteCart = async (uid: string): Promise<CartItem[]> => {
    try {
      const record = await pb
        .collection(CARTS_COLLECTION)
        .getFirstListItem<CartRecord>(`user_id = "${uid}"`)

      cartRecordIdRef.current = record.id
      return parseItemsFromUnknown(record.items)
    } catch {
      // If collection/record doesn't exist, treat as empty.
      cartRecordIdRef.current = null
      return []
    }
  }

  const saveRemoteCart = async (uid: string, nextItems: CartItem[]) => {
    try {
      const payload = {
        user_id: uid,
        items: nextItems,
      }

      if (cartRecordIdRef.current) {
        await pb.collection(CARTS_COLLECTION).update(cartRecordIdRef.current, payload)
        return
      }

      const created = await pb.collection(CARTS_COLLECTION).create<CartRecord>(payload)
      cartRecordIdRef.current = created.id
    } catch (err) {
      // Best-effort; we still keep localStorage cache.
      console.warn("SAVE CART REMOTE FAILED:", err)
    }
  }

  // Track PocketBase auth changes so cart switches correctly between guest/user.
  // Note: setState calls are inside subscription callback (external system),
  // which satisfies the project's react-hooks/set-state-in-effect rule.
  useEffect(() => {
    if (!mounted) return
    let prevUserId: string | null = storefrontUserIdFromRecord(
      pb.authStore.record as { id?: string; role?: string }
    )

    const handleAuthChange = () => {
      const nextUserId: string | null = storefrontUserIdFromRecord(
        pb.authStore.record as { id?: string; role?: string }
      )
      setUserId(nextUserId)

      if (typeof window === "undefined") return

      const loadLocal = (uid: string | null) => safeParseItems(window.localStorage.getItem(getStorageKey(uid)))

      // logout => load guest
      if (!nextUserId) {
        cartRecordIdRef.current = null
        setItems(loadLocal(null))
        prevUserId = null
        hasLoadedRemoteRef.current = false
        return
      }

      // login / switch user => load remote
      void (async () => {
        const remote = await loadRemoteCart(nextUserId)
        hasLoadedRemoteRef.current = true

        // If user just logged in: merge guest cart into remote
        if (!prevUserId && nextUserId) {
          const guestItems = loadLocal(null)
          if (guestItems.length > 0) {
            const merged = mergeItems(remote, guestItems)
            // clear guest cache & update remote
            window.localStorage.setItem(STORAGE_KEY_GUEST, JSON.stringify([]))
            await saveRemoteCart(nextUserId, merged)
            setItems(merged)
            prevUserId = nextUserId
            return
          }
        }

        // If remote empty but local user cache exists, prefer local then push to remote
        const localUserItems = loadLocal(nextUserId)
        const next = remote.length > 0 ? remote : localUserItems
        if (remote.length === 0 && localUserItems.length > 0) {
          await saveRemoteCart(nextUserId, localUserItems)
        }

        setItems(next)
        prevUserId = nextUserId
        if (next.length > 0) {
          queueMicrotask(() => void refreshCartStock())
        }
      })()
    }

    const unsub = pb.authStore.onChange(handleAuthChange, true)

    return () => {
      unsub?.()
    }
  }, [mounted])

  // Persist cart
  useEffect(() => {
    if (!mounted) return
    if (typeof window === "undefined") return

    window.localStorage.setItem(key, JSON.stringify(items))
  }, [items, key, mounted])

  // Persist to server (best-effort, debounced)
  useEffect(() => {
    if (!mounted) return
    if (!userId) return
    if (!hasLoadedRemoteRef.current) return

    const timer = window.setTimeout(() => {
      void saveRemoteCart(userId, items)
    }, 600)

    return () => window.clearTimeout(timer)
  }, [items, userId, mounted])

  const cartLinesKey = useMemo(
    () =>
      items
        .map((i) => `${i.product_id}::${i.variant_id || ""}`)
        .sort()
        .join("|"),
    [items],
  )

  // Sinkron stok live dari PocketBase saat isi keranjang berubah.
  useEffect(() => {
    if (!mounted || !items.length) return
    const timer = window.setTimeout(() => {
      void refreshCartStock()
    }, 350)
    return () => window.clearTimeout(timer)
  }, [mounted, cartLinesKey, refreshCartStock, items.length])

  useEffect(() => {
    if (!mounted) return
    const onFocus = () => void refreshCartStock()
    window.addEventListener("focus", onFocus)
    return () => window.removeEventListener("focus", onFocus)
  }, [mounted, refreshCartStock])

  const addToCart = async (item: CartItemInput): Promise<boolean> => {
    const uid = pb.authStore.record?.id || null
    if (!uid) {
      window.location.href = "/register"
      return false
    }

    const product_id = String(item.product_id || "").trim()
    if (!product_id) return false

    const variant_id = item.variant_id ? String(item.variant_id).trim() : undefined
    const cartId = buildCartItemId(product_id, variant_id)
    const lineKey = cartLineStockKey(product_id, variant_id)

    let limits: Record<string, number>
    try {
      limits = await fetchStockLimits([{ product_id, variant_id, name: item.name }])
    } catch (err) {
      console.warn("addToCart stock check failed:", err)
      return false
    }

    const max = limits[lineKey] ?? 0
    setStockLimits((prev) => ({ ...prev, [lineKey]: max }))

    if (max <= 0) {
      dispatchCartStockToast(cartAddBlockedMessage("ID", item.name || "Produk"))
      return false
    }

    const addQty = Math.max(1, Number(item.quantity) || 1)
    let blockedByMax = false

    setItems((prev) => {
      const exist = prev.find((i) => i.id === cartId)
      const desired = exist ? exist.quantity + addQty : addQty
      const nextQty = clampQuantityToStock(desired, max)
      if (desired > nextQty) blockedByMax = true

      if (exist) {
        return prev.map((i) => (i.id === cartId ? { ...i, quantity: nextQty } : i))
      }
      return [
        ...prev,
        {
          ...item,
          id: cartId,
          product_id,
          variant_id,
          quantity: nextQty,
          selected: item.selected ?? true,
        } as CartItem,
      ]
    })

    if (blockedByMax) {
      dispatchCartStockToast(cartMaxStockMessage("ID", item.name || "Produk", max))
    }

    return true
  }

  const setItemQty = (id: string, qty: number) => {
    setItems((prev) =>
      prev.map((i) => {
        if (i.id !== id) return i
        const key = cartLineStockKey(i.product_id, i.variant_id)
        const max = stockLimits[key]
        const next =
          max !== undefined ? clampQuantityToStock(qty, max) : Math.max(1, Math.floor(qty) || 1)
        if (max !== undefined && qty > max) {
          dispatchCartStockToast(cartMaxStockMessage("ID", i.name, max))
        }
        return { ...i, quantity: next || 1 }
      }),
    )
  }

  const updateQty = (id: string, qty: number) => {
    if (qty < 1) return
    setItems((prev) =>
      prev.map((i) => {
        if (i.id !== id) return i
        const key = cartLineStockKey(i.product_id, i.variant_id)
        const max = stockLimits[key]
        if (max === undefined) {
          void refreshCartStock()
          return { ...i, quantity: Math.max(1, qty) }
        }
        const next = clampQuantityToStock(qty, max)
        if (qty > next) {
          dispatchCartStockToast(cartMaxStockMessage("ID", i.name, max))
        }
        return { ...i, quantity: next || 1 }
      }),
    )
  }

  const toggleItem = (id: string) => {
    setItems((prev) =>
      prev.map((i) =>
        i.id === id ? { ...i, selected: !i.selected } : i
      )
    )
  }

  const toggleAll = () => {
    setItems((prev) => {
      const allSelected = prev.every((i) => i.selected)
      return prev.map((i) => ({ ...i, selected: !allSelected }))
    })
  }

  const setAllSelected = (selected: boolean) => {
    setItems((prev) => prev.map((i) => ({ ...i, selected })))
  }

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id))
  }

  const removeSelected = () => {
    setItems((prev) => prev.filter((i) => !i.selected))
  }

  const clearCart = () => {
    setItems([])
    setStockLimits({})
  }

  return (
    <CartContext.Provider
      value={{
        items,
        stockLimits,
        stockSyncing,
        refreshCartStock,
        getMaxQty,
        addToCart,
        setItemQty,
        updateQty,
        toggleItem,
        toggleAll,
        setAllSelected,
        removeItem,
        removeSelected,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  )
}

export const useCart = () => {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error("CartContext error")
  return ctx
}
