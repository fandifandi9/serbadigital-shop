"use client"

import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
import { useApp } from "@/context/AppContext"
import { useStoreIdentity } from "@/context/StoreIdentityContext"
import { fetchPublicStoreProfile, whatsAppLinkFromProfile, type PublicStoreProfile } from "@/lib/storeProfilePublic"

export default function Footer() {
  const [profile, setProfile] = useState<PublicStoreProfile>({
    store_name: "",
    store_address: "",
    store_phone: "",
    store_email: "",
    social_instagram: "",
    social_facebook: "",
    social_tiktok: "",
    social_youtube: "",
    social_whatsapp: "",
  })
  const { lang } = useApp()

  useEffect(() => {
    const load = async () => {
      try {
        setProfile(await fetchPublicStoreProfile())
      } catch {
        // use static fallback
      }
    }
    void load()
  }, [])

  const socialLinks = useMemo(
    () =>
      [
        { label: "Instagram", href: profile.social_instagram },
        { label: "Facebook", href: profile.social_facebook },
        { label: "TikTok", href: profile.social_tiktok },
        { label: "YouTube", href: profile.social_youtube },
        { label: "WhatsApp", href: whatsAppLinkFromProfile(profile) },
      ].filter((item) => item.href),
    [profile]
  )

  const { identity } = useStoreIdentity()
  const storeName = profile.store_name?.trim() || identity.storeName

  return (
    <footer className="bg-black text-white px-10 py-12">

      <div className="max-w-6xl mx-auto grid gap-10 text-sm sm:grid-cols-2 lg:grid-cols-4">

        <div>
          <h3 className="font-bold mb-4">{storeName}</h3>
          <p className="text-gray-400">
            {lang === "EN"
              ? "Trusted online shopping platform for electronics and digital needs."
              : "Platform belanja online terpercaya untuk kebutuhan elektronik dan digital."}
          </p>
        </div>

        <div>
          <h3 className="font-bold mb-4">{lang === "EN" ? "Menu" : "Navigasi"}</h3>
          <ul className="space-y-2 text-gray-400">
            <li>
              <Link href="/" className="transition hover:text-white">
                {lang === "EN" ? "Home" : "Beranda"}
              </Link>
            </li>
            <li>
              <Link href="/products" className="transition hover:text-white">
                {lang === "EN" ? "Products" : "Produk"}
              </Link>
            </li>
            <li>
              <Link href="/about" className="transition hover:text-white">
                {lang === "EN" ? "About" : "Tentang"}
              </Link>
            </li>
            <li>
              <Link href="/contact" className="transition hover:text-white">
                {lang === "EN" ? "Contact" : "Kontak"}
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="font-bold mb-4">{lang === "EN" ? "Policies" : "Kebijakan"}</h3>
          <ul className="space-y-2 text-gray-400">
            <li>
              <Link href="/kebijakan-privasi" className="transition hover:text-white">
                {lang === "EN" ? "Privacy Policy" : "Kebijakan Privasi"}
              </Link>
            </li>
            <li>
              <Link href="/syarat-ketentuan" className="transition hover:text-white">
                {lang === "EN" ? "Terms of Use" : "Syarat & Ketentuan"}
              </Link>
            </li>
            <li>
              <Link href="/pengiriman-retur" className="transition hover:text-white">
                {lang === "EN" ? "Shipping & Returns" : "Pengiriman & Retur"}
              </Link>
            </li>
            <li>
              <Link href="/garansi-produk" className="transition hover:text-white">
                {lang === "EN" ? "Product Warranty" : "Garansi Produk"}
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="font-bold mb-4">{lang === "EN" ? "Contact" : "Kontak"}</h3>
          <p className="text-gray-400">{profile.store_address?.trim() || "Jakarta, Indonesia"}</p>
          {profile.store_phone ? <p className="text-gray-400 mt-1">{profile.store_phone}</p> : null}
          {profile.store_email ? <p className="text-gray-400 mt-1">{profile.store_email}</p> : null}
          {socialLinks.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {socialLinks.map((item) => (
                <a
                  key={item.label}
                  href={item.href}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-full border border-white/20 px-3 py-1 text-xs text-gray-300 hover:text-white"
                >
                  {item.label}
                </a>
              ))}
            </div>
          ) : null}
        </div>

      </div>

      <div className="text-center text-gray-500 text-xs mt-10 border-t pt-6">
        © 2026 {storeName}
      </div>

    </footer>
  )
}