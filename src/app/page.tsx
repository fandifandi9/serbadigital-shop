import type { Metadata } from "next"
import HomePageClient from "@/components/home/HomePageClient"
import { buildPublicMetadata } from "@/lib/seo"
import { HOME_SEO_DESCRIPTION, HOME_SEO_TITLE } from "@/lib/siteBrand"

export const metadata: Metadata = buildPublicMetadata({
  path: "/",
  title: HOME_SEO_TITLE,
  description: HOME_SEO_DESCRIPTION,
})

export default function HomePage() {
  return <HomePageClient />
}
