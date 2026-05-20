import type { Metadata } from "next"
import { buildPublicMetadata } from "@/lib/seo"

export const metadata: Metadata = buildPublicMetadata({
  title: "Kontak",
  description: "Hubungi SERBADIGITAL.ID — WhatsApp, email, dan lokasi toko.",
  path: "/contact",
})

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children
}
