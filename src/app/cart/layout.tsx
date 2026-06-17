import type { Metadata } from "next"
import { SEO_NOINDEX, brandedPageTitle } from "@/lib/seo"

export const metadata: Metadata = {
  ...SEO_NOINDEX,
  title: brandedPageTitle("Keranjang"),
}

export default function CartLayout({ children }: { children: React.ReactNode }) {
  return children
}
