"use client"

import { useEffect, useMemo, useState } from "react"
import { useApp } from "@/context/AppContext"
import { pb } from "@/lib/pocketbase"

type StoreProfile = {
  store_name?: string
  store_address?: string
  store_phone?: string
  store_email?: string
  social_instagram?: string
  social_facebook?: string
  social_tiktok?: string
  social_youtube?: string
  social_whatsapp?: string
}

export default function ContactPage() {
  const { lang } = useApp()
  const [profile, setProfile] = useState<StoreProfile>({})
  const [loading, setLoading] = useState(true)
  const [quickName, setQuickName] = useState("")
  const [quickMessage, setQuickMessage] = useState("")

  useEffect(() => {
    const load = async () => {
      try {
        const rows = await pb.collection("settings").getFullList({ sort: "-updated", perPage: 1 })
        const s = rows?.[0] as StoreProfile | undefined
        if (s) setProfile(s)
      } catch {
        setProfile({})
      } finally {
        setLoading(false)
      }
    }
    void load()
  }, [])

  const storeName = profile.store_name?.trim() || "SERBADIGITAL.ID"
  const waLink = profile.social_whatsapp
    ? `https://wa.me/${String(profile.social_whatsapp).replace(/\D/g, "")}`
    : ""

  const socialLinks = useMemo(
    () =>
      [
        { label: "Instagram", href: profile.social_instagram || "" },
        { label: "Facebook", href: profile.social_facebook || "" },
        { label: "TikTok", href: profile.social_tiktok || "" },
        { label: "YouTube", href: profile.social_youtube || "" },
        { label: "WhatsApp", href: waLink },
      ].filter((item) => item.href),
    [profile, waLink]
  )

  const mapsLink = useMemo(() => {
    const q = profile.store_address?.trim() || storeName
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`
  }, [profile.store_address, storeName])

  const mapsEmbedLink = useMemo(() => {
    const q = profile.store_address?.trim() || storeName
    return `https://www.google.com/maps?q=${encodeURIComponent(q)}&output=embed`
  }, [profile.store_address, storeName])

  const waQuickLink = useMemo(() => {
    if (!waLink) return ""
    const intro =
      lang === "EN"
        ? `Hello ${storeName}, I want to ask about your products.`
        : `Halo ${storeName}, saya ingin tanya seputar produk.`
    const body = [quickName ? `${lang === "EN" ? "Name" : "Nama"}: ${quickName}` : "", quickMessage || intro]
      .filter(Boolean)
      .join("\n")
    return `${waLink}?text=${encodeURIComponent(body)}`
  }, [waLink, lang, storeName, quickName, quickMessage])

  const emailQuickLink = useMemo(() => {
    if (!profile.store_email) return ""
    const subject = lang === "EN" ? `Inquiry for ${storeName}` : `Pertanyaan untuk ${storeName}`
    const intro =
      lang === "EN"
        ? `Hello ${storeName}, I want to ask about your products.`
        : `Halo ${storeName}, saya ingin tanya seputar produk.`
    const body = [quickName ? `${lang === "EN" ? "Name" : "Nama"}: ${quickName}` : "", quickMessage || intro]
      .filter(Boolean)
      .join("\n")
    return `mailto:${profile.store_email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
  }, [profile.store_email, lang, storeName, quickName, quickMessage])

  return (
    <section className="mx-auto max-w-5xl px-6 py-12 md:py-16">
      <header className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">
          {lang === "EN" ? "Contact Us" : "Kontak Kami"}
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-600 md:text-base">
          {lang === "EN"
            ? `Need help with products, ordering, shipping, or support? Contact ${storeName} through the channels below.`
            : `Butuh bantuan terkait produk, pemesanan, pengiriman, atau dukungan lainnya? Hubungi ${storeName} melalui kanal berikut.`}
        </p>
      </header>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">{lang === "EN" ? "Store Information" : "Informasi Toko"}</h2>
          {loading ? (
            <p className="mt-3 text-sm text-slate-500">{lang === "EN" ? "Loading..." : "Memuat..."}</p>
          ) : (
            <div className="mt-4 space-y-3 text-sm text-slate-700">
              <p>
                <span className="font-semibold text-slate-900">{lang === "EN" ? "Store Name" : "Nama Toko"}:</span>{" "}
                {storeName}
              </p>
              <p>
                <span className="font-semibold text-slate-900">{lang === "EN" ? "Address" : "Alamat"}:</span>{" "}
                {profile.store_address?.trim() || (lang === "EN" ? "Not set yet" : "Belum diatur")}
              </p>
              <p>
                <span className="font-semibold text-slate-900">{lang === "EN" ? "Phone" : "Telepon"}:</span>{" "}
                {profile.store_phone?.trim() || (lang === "EN" ? "Not set yet" : "Belum diatur")}
              </p>
              <p>
                <span className="font-semibold text-slate-900">Email:</span>{" "}
                {profile.store_email?.trim() || (lang === "EN" ? "Not set yet" : "Belum diatur")}
              </p>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">{lang === "EN" ? "Contact Channels" : "Kanal Kontak"}</h2>
          <div className="mt-4 space-y-2">
            {profile.store_email ? (
              <a
                href={`mailto:${profile.store_email}`}
                className="block rounded-xl border border-slate-200 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50"
              >
                Email: {profile.store_email}
              </a>
            ) : null}
            {profile.store_phone ? (
              <a
                href={`tel:${profile.store_phone}`}
                className="block rounded-xl border border-slate-200 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50"
              >
                {lang === "EN" ? "Phone" : "Telepon"}: {profile.store_phone}
              </a>
            ) : null}
            {waLink ? (
              <a
                href={waLink}
                target="_blank"
                rel="noreferrer"
                className="block rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-800 hover:bg-emerald-100"
              >
                WhatsApp: {profile.social_whatsapp}
              </a>
            ) : null}
          </div>

          {socialLinks.length > 0 ? (
            <div className="mt-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {lang === "EN" ? "Social Media" : "Media Sosial"}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {socialLinks.map((item) => (
                  <a
                    key={item.label}
                    href={item.href}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-full border border-slate-200 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                  >
                    {item.label}
                  </a>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">
            {lang === "EN" ? "Operating Hours" : "Jam Operasional"}
          </h2>
          <div className="mt-4 space-y-2 text-sm text-slate-700">
            <p>
              <span className="font-semibold text-slate-900">Senin - Jumat:</span> 09:00 - 20:00
            </p>
            <p>
              <span className="font-semibold text-slate-900">Sabtu:</span> 09:00 - 18:00
            </p>
            <p>
              <span className="font-semibold text-slate-900">Minggu / Libur:</span> 10:00 - 15:00
            </p>
            <p className="pt-2 text-xs text-slate-500">
              {lang === "EN"
                ? "Operational schedule can be adjusted during national holidays."
                : "Jadwal operasional dapat menyesuaikan pada hari libur nasional."}
            </p>
          </div>
          <a
            href={mapsLink}
            target="_blank"
            rel="noreferrer"
            className="mt-4 inline-flex rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            {lang === "EN" ? "Open in Google Maps" : "Buka di Google Maps"}
          </a>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">
            {lang === "EN" ? "Quick Message" : "Pesan Cepat"}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {lang === "EN"
              ? "Send your message directly to WhatsApp or email."
              : "Kirim pesan langsung ke WhatsApp atau email toko."}
          </p>
          <div className="mt-4 space-y-3">
            <input
              value={quickName}
              onChange={(e) => setQuickName(e.target.value)}
              placeholder={lang === "EN" ? "Your name (optional)" : "Nama Anda (opsional)"}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-slate-400"
            />
            <textarea
              value={quickMessage}
              onChange={(e) => setQuickMessage(e.target.value)}
              rows={4}
              placeholder={lang === "EN" ? "Write your message..." : "Tulis pesan Anda..."}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-slate-400"
            />
            <div className="flex flex-wrap gap-2">
              {waQuickLink ? (
                <a
                  href={waQuickLink}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  {lang === "EN" ? "Send via WhatsApp" : "Kirim via WhatsApp"}
                </a>
              ) : null}
              {emailQuickLink ? (
                <a
                  href={emailQuickLink}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {lang === "EN" ? "Send via Email" : "Kirim via Email"}
                </a>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:p-6">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-slate-900">
            {lang === "EN" ? "Store Location Map" : "Peta Lokasi Toko"}
          </h2>
          <a
            href={mapsLink}
            target="_blank"
            rel="noreferrer"
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {lang === "EN" ? "Open full map" : "Buka peta penuh"}
          </a>
        </div>
        <div className="overflow-hidden rounded-xl border border-slate-200">
          <iframe
            src={mapsEmbedLink}
            className="h-[320px] w-full md:h-[420px]"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            title={lang === "EN" ? "Store location map" : "Peta lokasi toko"}
          />
        </div>
      </div>
    </section>
  )
}

