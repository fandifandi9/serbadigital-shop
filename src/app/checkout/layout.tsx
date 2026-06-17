import type { Metadata } from "next"
import { SEO_NOINDEX, brandedPageTitle } from "@/lib/seo"

export const metadata: Metadata = {
  ...SEO_NOINDEX,
  title: brandedPageTitle("Checkout"),
}

export default function CheckoutLayout({ children }: { children: React.ReactNode }) {
  return children
}
