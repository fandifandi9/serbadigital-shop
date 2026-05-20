import type { Metadata } from "next"
import { buildPublicMetadata } from "@/lib/seo"

export const metadata: Metadata = buildPublicMetadata({
  title: "Tentang Kami",
  description: "Profil SERBADIGITAL.ID — toko elektronik dan digital terpercaya sejak 2015.",
  path: "/about",
})

export default function AboutLayout({ children }: { children: React.ReactNode }) {
  return children
}
