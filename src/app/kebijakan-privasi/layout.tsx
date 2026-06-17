import type { Metadata } from "next"
import { LEGAL_PAGES } from "@/lib/legalContent"
import { buildBilingualPublicMetadata } from "@/lib/seo"

const page = LEGAL_PAGES.privacy

export const metadata: Metadata = buildBilingualPublicMetadata({
  titleId: page.id.metaTitle,
  titleEn: page.en.metaTitle,
  descriptionId: page.id.metaDescription,
  descriptionEn: page.en.metaDescription,
  path: page.path,
})

export default function KebijakanPrivasiLayout({ children }: { children: React.ReactNode }) {
  return children
}
