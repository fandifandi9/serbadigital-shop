import type { Metadata } from "next"
import { SEO_NOINDEX } from "@/lib/seo"

export const metadata: Metadata = {
  ...SEO_NOINDEX,
  title: "Pesanan",
}

export default function OrdersLayout({ children }: { children: React.ReactNode }) {
  return children
}
