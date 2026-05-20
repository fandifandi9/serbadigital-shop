import type { Metadata } from "next"
import { SEO_NOINDEX } from "@/lib/seo"

export const metadata: Metadata = {
  ...SEO_NOINDEX,
  title: "Daftar",
}

export default function RegisterLayout({ children }: { children: React.ReactNode }) {
  return children
}
