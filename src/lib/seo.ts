import type { Metadata } from "next"
import {
  BRAND_DESCRIPTION,
  BRAND_NAME,
  DEFAULT_OG_IMAGE_PATH,
  OG_IMAGE_HEIGHT,
  OG_IMAGE_WIDTH,
  absoluteUrl,
  siteUrl,
} from "@/lib/siteBrand"

export const SEO_NOINDEX: Metadata = {
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
}

/** Judul lengkap untuk `<title>`, OG, dan Twitter. */
function brandedTitle(segment: string): string {
  return `${segment} | ${BRAND_NAME}`
}

/** Title metadata dengan suffix brand — satu mekanisme untuk seluruh situs. */
export function brandedPageTitle(segment: string): Metadata["title"] {
  return { absolute: brandedTitle(segment) }
}

function resolveImageUrl(imagePath?: string): string {
  if (!imagePath) return absoluteUrl(DEFAULT_OG_IMAGE_PATH)
  if (/^https?:\/\//i.test(imagePath)) return imagePath
  return absoluteUrl(imagePath)
}

function isDefaultOgImage(imagePath?: string): boolean {
  if (!imagePath) return true
  return imagePath === DEFAULT_OG_IMAGE_PATH || imagePath.startsWith("/api/og-image")
}

/** Metadata gambar sosial — OG dan Twitter memakai URL yang sama. */
export function buildSocialImages(imagePath?: string) {
  const url = resolveImageUrl(imagePath)
  if (isDefaultOgImage(imagePath)) {
    return [
      {
        url,
        width: OG_IMAGE_WIDTH,
        height: OG_IMAGE_HEIGHT,
        alt: BRAND_NAME,
        type: "image/png" as const,
      },
    ]
  }
  return [{ url, alt: BRAND_NAME }]
}

export function buildPublicMetadata(options: {
  title?: string
  description?: string
  path?: string
  imagePath?: string
}): Metadata {
  const segment = options.title?.trim()
  const description = options.description?.trim() || BRAND_DESCRIPTION
  const canonical = options.path ? absoluteUrl(options.path) : siteUrl()
  const images = buildSocialImages(options.imagePath)
  const socialTitle = segment ? brandedTitle(segment) : BRAND_NAME

  return {
    title: segment ? brandedPageTitle(segment) : { absolute: BRAND_NAME },
    description,
    alternates: { canonical },
    openGraph: {
      type: "website",
      locale: "id_ID",
      url: canonical,
      siteName: BRAND_NAME,
      title: socialTitle,
      description,
      images,
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
      images: images.map((img) => img.url),
    },
  }
}

/** Metadata bilingual — konten halaman mengikuti toggle bahasa (ID/EN). */
export function buildBilingualPublicMetadata(options: {
  titleId: string
  titleEn: string
  descriptionId: string
  descriptionEn: string
  path: string
  imagePath?: string
}): Metadata {
  const description = options.descriptionId.trim()
  const canonical = absoluteUrl(options.path)
  const images = buildSocialImages(options.imagePath)
  const socialTitle = brandedTitle(options.titleId)
  const socialTitleEn = brandedTitle(options.titleEn)

  return {
    title: brandedPageTitle(options.titleId),
    description,
    alternates: {
      canonical,
      languages: {
        id: canonical,
        en: canonical,
        "x-default": canonical,
      },
    },
    openGraph: {
      type: "website",
      locale: "id_ID",
      alternateLocale: ["en_US"],
      url: canonical,
      siteName: BRAND_NAME,
      title: socialTitle,
      description,
      images,
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
      images: images.map((img) => img.url),
    },
    other: {
      "og:title:en": socialTitleEn,
      "og:description:en": options.descriptionEn.trim(),
    },
  }
}
