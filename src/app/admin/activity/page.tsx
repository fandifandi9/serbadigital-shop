"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"

/** Aktivitas terpusat dipindah ke badge per modul di sidebar. */
export default function AdminActivityRedirectPage() {
  const router = useRouter()

  useEffect(() => {
    router.replace("/admin/orders")
  }, [router])

  return (
    <p className="text-sm text-slate-500">
      Mengalihkan… Notifikasi admin sekarang tampil di menu masing-masing modul (Pesanan, Affiliate, dll.).
    </p>
  )
}
