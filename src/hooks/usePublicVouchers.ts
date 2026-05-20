"use client"

import { useEffect, useMemo, useState } from "react"
import { pb } from "@/lib/pocketbase"
import {
  partitionPublicVouchers,
  sortVouchersByImpact,
  type VoucherRecord,
} from "@/lib/vouchers"

export function usePublicVouchers() {
  const [rows, setRows] = useState<VoucherRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      setLoading(true)
      setError(false)
      try {
        const list = await pb.collection("vouchers").getFullList<VoucherRecord>({
          sort: "-created",
          filter: "is_active = true",
        })
        if (!cancelled) setRows(list || [])
      } catch {
        if (!cancelled) {
          setRows([])
          setError(true)
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [])

  const { active, upcoming } = useMemo(() => partitionPublicVouchers(rows), [rows])
  const activeSorted = useMemo(() => sortVouchersByImpact(active), [active])
  const priceVouchers = useMemo(() => activeSorted.filter((v) => String(v.benefit_scope || "price").toLowerCase() !== "shipping"), [activeSorted])
  const shippingVouchers = useMemo(() => activeSorted.filter((v) => String(v.benefit_scope || "").toLowerCase() === "shipping"), [activeSorted])

  return {
    loading,
    error,
    active: activeSorted,
    upcoming,
    priceVouchers,
    shippingVouchers,
    hasAny: activeSorted.length > 0 || upcoming.length > 0,
  }
}
