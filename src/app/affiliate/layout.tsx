import type { Metadata } from "next"
import { buildPublicMetadata } from "@/lib/seo"
import AffiliateClientLayout from "./AffiliateClientLayout"

export const metadata: Metadata = buildPublicMetadata({
  title: "Program Affiliate",
  description:
    "Gabung program affiliate SERBADIGITAL.ID — promosikan produk, pantau komisi, dan kembangkan penghasilan tambahan Anda.",
  path: "/affiliate",
})

export default function AffiliateLayout({ children }: { children: React.ReactNode }) {
  return <AffiliateClientLayout>{children}</AffiliateClientLayout>
}
