"use client"

import Link from "next/link"
import { Bell, Check, LayoutDashboard } from "lucide-react"

type Props = {
  en?: boolean
  email?: string
}

export default function AffiliateApplySuccessStep({ en = false, email }: Props) {
  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-8 text-center shadow-sm sm:p-10">
      <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
        <Check className="h-7 w-7" />
      </span>
      <h1 className="mt-6 text-2xl font-bold text-gray-900">
        {en ? "Registration submitted!" : "Pendaftaran Terkirim!"}
      </h1>
      <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-gray-600">
        {en ? (
          <>
            Thank you for applying to the Serbadigital affiliate program. Our team will review your
            application within <strong>1–3 business days</strong>.
          </>
        ) : (
          <>
            Terima kasih telah mendaftar sebagai Affiliate Serbadigital. Tim kami akan mereview
            pendaftaran Anda dalam <strong>1–3 hari kerja</strong>.
          </>
        )}
      </p>

      <div className="mx-auto mt-6 max-w-lg rounded-xl border border-amber-100 bg-amber-50 px-4 py-4 text-left text-sm text-amber-950">
        <p className="flex items-center gap-2 font-semibold">
          <Bell className="h-4 w-4 shrink-0" />
          {en ? "Check your notifications" : "Cek notifikasi Anda"}
        </p>
        <p className="mt-2 text-amber-900/90">
          {en ? (
            <>
              Status <strong>waiting for admin review</strong> is in your account notifications
              {email ? ` (${email})` : ""}. Open the bell icon in the header or the page below.
            </>
          ) : (
            <>
              Status <strong>menunggu review admin</strong> ada di notifikasi akun Anda
              {email ? ` (${email})` : ""}. Buka ikon lonceng di header atau halaman di bawah.
            </>
          )}
        </p>
        <Link
          href="/profile/notifications"
          className="mt-3 inline-block font-semibold text-amber-950 underline"
        >
          {en ? "Open notifications →" : "Buka notifikasi →"}
        </Link>
      </div>

      <div className="mx-auto mt-8 max-w-lg rounded-xl bg-gray-50 p-5 text-left text-sm text-gray-700">
        <p className="font-semibold text-gray-900">{en ? "Next steps:" : "Langkah selanjutnya:"}</p>
        <ol className="mt-3 list-decimal space-y-2 pl-5">
          <li>
            {en
              ? "Wait for admin approval (you will be notified)."
              : "Tunggu persetujuan admin (Anda akan diberi notifikasi)."}
          </li>
          <li>
            {en
              ? "If approved, access the affiliate portal with your account."
              : "Jika disetujui, akses portal affiliate dengan akun Anda."}
          </li>
          <li>
            {en
              ? "Choose products to promote and share your referral link."
              : "Pilih produk untuk dipromosikan dan bagikan link referral."}
          </li>
          <li>{en ? "Start earning commission!" : "Mulai hasilkan komisi!"}</li>
        </ol>
      </div>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
        <Link
          href="/"
          className="rounded-xl border border-gray-200 px-6 py-3 text-sm font-semibold text-gray-800 hover:bg-gray-50"
        >
          {en ? "Back to store" : "Kembali ke Toko"}
        </Link>
        <Link
          href="/profile/notifications"
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 px-6 py-3 text-sm font-semibold text-gray-800 hover:bg-gray-50"
        >
          <Bell className="h-4 w-4" />
          {en ? "Notifications" : "Notifikasi"}
        </Link>
        <Link
          href="/affiliate"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-gray-900 px-6 py-3 text-sm font-semibold text-white hover:bg-gray-800"
        >
          <LayoutDashboard className="h-4 w-4" />
          {en ? "Affiliate portal" : "Portal Affiliate"}
        </Link>
      </div>
    </div>
  )
}
