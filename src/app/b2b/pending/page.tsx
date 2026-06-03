"use client"

import Link from "next/link"
import { Clock } from "lucide-react"
import { useApp } from "@/context/AppContext"

export default function B2bPendingPage() {
  const { lang } = useApp()
  const en = lang === "EN"

  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <Clock className="mx-auto mb-4 h-12 w-12 text-amber-500" />
      <h1 className="text-xl font-bold text-gray-900">
        {en ? "Application under review" : "Pengajuan sedang ditinjau"}
      </h1>
      <p className="mt-2 text-sm text-gray-600">
        {en
          ? "Admin will assign your partner tier after approval. You will then access the B2B price catalog."
          : "Admin akan menetapkan tier mitra setelah disetujui. Anda kemudian bisa mengakses katalog harga B2B."}
      </p>
      <Link
        href="/"
        className="mt-8 inline-block rounded-xl bg-gray-900 px-6 py-3 text-sm font-semibold text-white"
      >
        {en ? "Back to store" : "Ke beranda"}
      </Link>
    </div>
  )
}
