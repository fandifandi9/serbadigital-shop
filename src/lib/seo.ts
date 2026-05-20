import type { Metadata } from "next"
import { BRAND_DESCRIPTION, BRAND_NAME, absoluteUrl, siteUrl } from "@/lib/siteBrand"

export const SEO_NOINDEX: Metadata = {
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
}

export function buildPublicMetadata(options: {
  title?: string
  description?: string
  path?: string
  imagePath?: string
}): Metadata {
  const title = options.title ? `${options.title} | ${BRAND_NAME}` : BRAND_NAME
  const description = options.description?.trim() || BRAND_DESCRIPTION
  const canonical = options.path ? absoluteUrl(options.path) : siteUrl()
  const image = absoluteUrl(options.imagePath || "/icons/icon.svg")

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      type: "website",
      locale: "id_ID",
      url: canonical,
      siteName: BRAND_NAME,
      title,
      description,
      images: [{ url: image, alt: BRAND_NAME }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  }
}
