import type { Metadata } from "next"
import { SEO_NOINDEX } from "@/lib/seo"
import AdminShell from "@/components/admin/AdminShell"

export const metadata: Metadata = {
  ...SEO_NOINDEX,
  title: {
    default: "Admin",
    template: "%s | Admin Serbadigital",
  },
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell>{children}</AdminShell>
}
