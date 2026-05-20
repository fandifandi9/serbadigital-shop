"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react"
import type { ReactNode } from "react"
import { pb } from "@/lib/pocketbase"
import { storefrontUserIdFromRecord } from "@/lib/authRoles"

export type WishlistItem = {
  id: string
  product_id: string
  user_id: string
  created?: string
}

type WishlistContextType = {
  productIds: Set<string>
  loading: boolean
  toggle: (productId: string) => Promise<void>
  isWished: (productId: string) => boolean
}

const WishlistContext = createContext<WishlistContextType | null>(null)

const COLLECTION = "wishlist_items"

export function WishlistProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(false)
  const recordIdByProductRef = useRef<Map<string, string>>(new Map())

  const load = async (uid: string) => {
    setLoading(true)
    try {
      const res = await pb.collection(COLLECTION).getFullList<WishlistItem>({
        filter: `user_id = "${uid}"`,
        sort: "-created",
      })

      const nextIds = new Set<string>()
      const map = new Map<string, string>()
      for (const item of res || []) {
        if (!item.product_id) continue
        nextIds.add(item.product_id)
        map.set(item.product_id, item.id)
      }
      recordIdByProductRef.current = map
      setIds(nextIds)
    } catch (err) {
      console.warn("LOAD WISHLIST FAILED:", err)
      recordIdByProductRef.current = new Map()
      setIds(new Set())
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const unsub = pb.authStore.onChange(() => {
      const uid = storefrontUserIdFromRecord(pb.authStore.record as { id?: string; role?: string })
      if (!uid) {
        recordIdByProductRef.current = new Map()
        setIds(new Set())
        return
      }
      void load(uid)
    }, true)

    return () => unsub?.()
  }, [])

  const toggle = useCallback(async (productId: string) => {
    const uid = storefrontUserIdFromRecord(pb.authStore.record as { id?: string; role?: string })
    if (!uid) {
      window.location.href = "/login"
      return
    }

    const current = new Set(ids)
    const isOn = current.has(productId)

    try {
      if (isOn) {
        const recordId = recordIdByProductRef.current.get(productId)
        if (recordId) {
          await pb.collection(COLLECTION).delete(recordId)
        } else {
          // fallback: delete by filter (best-effort)
          const rec = await pb
            .collection(COLLECTION)
            .getFirstListItem<WishlistItem>(`user_id = "${uid}" && product_id = "${productId}"`)
          await pb.collection(COLLECTION).delete(rec.id)
        }
        current.delete(productId)
        recordIdByProductRef.current.delete(productId)
        setIds(current)
        return
      }

      const created = await pb.collection(COLLECTION).create<WishlistItem>({
        user_id: uid,
        product_id: productId,
      })

      current.add(productId)
      recordIdByProductRef.current.set(productId, created.id)
      setIds(current)
    } catch (err) {
      console.error("TOGGLE WISHLIST FAILED:", err)
      alert("Gagal update wishlist")
    }
  }, [ids])

  const isWished = useMemo(() => (productId: string) => ids.has(productId), [ids])

  const value = useMemo<WishlistContextType>(
    () => ({
      productIds: ids,
      loading,
      toggle,
      isWished,
    }),
    [ids, loading, toggle, isWished]
  )

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>
}

export const useWishlist = () => {
  const ctx = useContext(WishlistContext)
  if (!ctx) throw new Error("WishlistContext error")
  return ctx
}
