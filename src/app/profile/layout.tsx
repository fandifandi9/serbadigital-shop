import type { Metadata } from "next"
import { SEO_NOINDEX } from "@/lib/seo"
import ProfileLayoutShell from "@/app/profile/ProfileLayoutShell"

export const metadata: Metadata = SEO_NOINDEX

export default function ProfileLayout({ children }: { children: React.ReactNode }) {
  return <ProfileLayoutShell>{children}</ProfileLayoutShell>
}
