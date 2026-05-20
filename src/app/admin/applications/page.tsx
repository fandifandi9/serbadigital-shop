"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"

/** Halaman legacy — pengajuan affiliate dikelola di /admin/affiliate */
export default function ApplicationsPage() {
  const router = useRouter()

  useEffect(() => {
    router.replace("/admin/affiliate")
  }, [router])

  return (
    <div className="p-6 text-sm text-gray-600">
      Mengalihkan ke halaman Affiliate…
    </div>
  )
}
