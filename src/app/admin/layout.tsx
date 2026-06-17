import type { Metadata } from "next"
import { SEO_NOINDEX } from "@/lib/seo"
import AdminShell from "@/components/admin/AdminShell"

export const metadata: Metadata = {
  ...SEO_NOINDEX,
  title: {
    default: "Admin",
    template: "%s | Admin Serbadigital",
  },
  icons: {
    icon: [{ url: "/api/favicon?size=32", type: "image/png", sizes: "32x32" }],
    apple: [{ url: "/api/favicon?size=180", type: "image/png", sizes: "180x180" }],
    shortcut: ["/api/favicon?size=32"],
  },
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell>{children}</AdminShell>
}
