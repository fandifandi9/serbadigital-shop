import type { Metadata } from "next"
import { buildPublicMetadata } from "@/lib/seo"
import B2bClientLayout from "./B2bClientLayout"

export const metadata: Metadata = buildPublicMetadata({
  title: "Program Mitra B2B",
  description:
    "Katalog grosir SERBADIGITAL.ID untuk mitra bisnis — harga khusus, stok jelas, dan dukungan penjualan profesional.",
  path: "/b2b",
})

export default function B2bLayout({ children }: { children: React.ReactNode }) {
  return <B2bClientLayout>{children}</B2bClientLayout>
}
