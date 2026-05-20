"use client"

import { Suspense, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { MapPin, Phone, User2 } from "lucide-react"
import { useApp } from "@/context/AppContext"
import { pb } from "@/lib/pocketbase"
import {
  consumeAuthReturnTo,
  getAuthReturnTo,
  isSafeInternalPath,
} from "@/lib/authNavigation"
import {
  markProfileOnboardingSkipped,
  needsProfileOnboarding,
  profileOnboardingSkipped,
} from "@/lib/profileCompletion"

const inputClass =
  "mt-2 h-12 w-full rounded-2xl border border-gray-200 px-4 text-sm outline-none focus:border-gray-900 focus:ring-2 focus:ring-gray-900/10"

function ProfileCompleteContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { storefrontUser: user, lang, setUser, setToast, ready } = useApp()
  const en = lang === "EN"

  const [name, setName] = useState("")
  const [phone, setPhone] = useState("")
  const [saving, setSaving] = useState(false)
  const [loadingProfile, setLoadingProfile] = useState(true)

  const nextPath = searchParams.get("next")?.trim() || getAuthReturnTo() || ""

  useEffect(() => {
    if (!ready || !user?.id) return

    const load = async () => {
      setLoadingProfile(true)
      try {
        const record = await pb.collection("users").getOne<{
          name?: string
          phone?: string
        }>(user.id)
        setName(String(record.name || user.name || "").trim())
        setPhone(String(record.phone || "").trim())

        if (
          !needsProfileOnboarding(user.id, record.phone) ||
          profileOnboardingSkipped(user.id)
        ) {
          finishRedirect()
        }
      } catch {
        setName(user.name || "")
      } finally {
        setLoadingProfile(false)
      }
    }

    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, user?.id])

  const finishRedirect = () => {
    if (nextPath && isSafeInternalPath(nextPath)) {
      consumeAuthReturnTo()
      router.replace(nextPath)
      return
    }
    const stored = consumeAuthReturnTo()
    router.replace(stored || "/")
  }

  const handleSkip = () => {
    if (user?.id) markProfileOnboardingSkipped(user.id)
    setToast({
      type: "success",
      message: en
        ? "You can complete your profile anytime from Account settings."
        : "Profil bisa dilengkapi kapan saja lewat menu Informasi Akun.",
    })
    finishRedirect()
  }

  const handleSave = async () => {
    if (!user?.id || saving) return
    const trimmedName = name.trim()
    const trimmedPhone = phone.trim()

    if (!trimmedName) {
      alert(en ? "Name is required." : "Nama wajib diisi.")
      return
    }
    if (!trimmedPhone) {
      alert(en ? "Phone number helps shipping & order updates." : "Nomor HP membantu pengiriman & update pesanan.")
      return
    }

    setSaving(true)
    try {
      await pb.collection("users").update(user.id, {
        name: trimmedName,
        phone: trimmedPhone,
      })
      setUser({
        ...user,
        name: trimmedName,
      })
      markProfileOnboardingSkipped(user.id)
      setToast({
        type: "success",
        message: en ? "Profile saved!" : "Profil tersimpan!",
      })
      finishRedirect()
    } catch {
      alert(en ? "Failed to save profile." : "Gagal menyimpan profil.")
    } finally {
      setSaving(false)
    }
  }

  if (!ready || !user) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-gray-500">
        {en ? "Loading…" : "Memuat…"}
      </div>
    )
  }

  if (loadingProfile) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-gray-500">
        {en ? "Loading…" : "Memuat…"}
      </div>
    )
  }

  return (
    <div className="px-6 py-8 sm:px-10 sm:py-10">
      <div className="mx-auto max-w-lg">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-600">
          {en ? "Welcome" : "Selamat datang"}
        </p>
        <h1 className="mt-2 text-2xl font-bold text-gray-900">
          {en ? "Complete your profile" : "Lengkapi profil Anda"}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-gray-600">
          {en
            ? "Add your phone number for checkout and shipping. You can add an address next or skip for now."
            : "Tambahkan nomor HP untuk checkout dan pengiriman. Alamat bisa ditambah setelah ini atau dilewati dulu."}
        </p>

        <div className="mt-8 space-y-5 rounded-3xl border border-gray-100 bg-gray-50/80 p-6">
          <label className="block">
            <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
              <User2 className="h-4 w-4" />
              {en ? "Full name" : "Nama lengkap"}
            </span>
            <input
              type="text"
              className={inputClass}
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
            />
          </label>

          <label className="block">
            <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
              <Phone className="h-4 w-4" />
              {en ? "Phone number" : "Nomor HP"}
            </span>
            <input
              type="tel"
              className={inputClass}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="08xxxxxxxxxx"
              autoComplete="tel"
            />
          </label>

          <Link
            href={
              nextPath && isSafeInternalPath(nextPath)
                ? `/profile/addresses?next=${encodeURIComponent(nextPath)}`
                : "/profile/addresses"
            }
            className="flex items-center gap-3 rounded-2xl border border-dashed border-gray-300 bg-white px-4 py-3 text-sm font-semibold text-gray-800 transition hover:border-gray-400 hover:bg-gray-50"
          >
            <MapPin className="h-5 w-5 text-gray-500" />
            {en ? "Add shipping address" : "Tambah alamat pengiriman"}
            <span className="ml-auto text-xs font-normal text-gray-400">{en ? "Optional" : "Opsional"}</span>
          </Link>
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className="flex-1 rounded-2xl bg-gray-900 py-3.5 text-sm font-semibold text-white hover:bg-black disabled:opacity-60"
          >
            {saving ? (en ? "Saving…" : "Menyimpan…") : en ? "Save & continue" : "Simpan & lanjut"}
          </button>
          <button
            type="button"
            onClick={handleSkip}
            className="rounded-2xl border border-gray-200 bg-white px-5 py-3.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            {en ? "Skip for now" : "Lewati dulu"}
          </button>
        </div>

        <p className="mt-4 text-center text-xs text-gray-400">
          {en ? "Skip goes to " : "Lewati mengarah ke "}
          {nextPath && isSafeInternalPath(nextPath)
            ? en
              ? "where you left off"
              : "halaman sebelumnya"
            : en
              ? "home page"
              : "beranda"}
        </p>
      </div>
    </div>
  )
}

export default function ProfileCompletePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[40vh] items-center justify-center text-sm text-gray-500">
          Memuat…
        </div>
      }
    >
      <ProfileCompleteContent />
    </Suspense>
  )
}
