import { absoluteUrl, DEFAULT_OG_IMAGE_PATH, siteUrl } from "@/lib/siteBrand"

type ProductJsonLdInput = {
  name: string
  description: string
  url: string
  imageUrl?: string
  price: number
  comparePrice?: number
  currency?: string
  sku?: string
  brand?: string
  category?: string
  rating?: number
  ratingCount?: number
  inStock: boolean
  condition?: "new" | "used" | string
}

export function productJsonLd(input: ProductJsonLdInput): Record<string, unknown> {
  const offers: Record<string, unknown> = {
    "@type": "Offer",
    url: input.url,
    priceCurrency: input.currency || "IDR",
    price: input.price,
    availability: input.inStock
      ? "https://schema.org/InStock"
      : "https://schema.org/OutOfStock",
    seller: {
      "@type": "Organization",
      name: "SERBADIGITAL.ID",
    },
  }

  if (input.condition === "new") {
    offers.itemCondition = "https://schema.org/NewCondition"
  } else if (input.condition === "used") {
    offers.itemCondition = "https://schema.org/UsedCondition"
  }

  const schema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: input.name,
    description: input.description,
    url: input.url,
    offers,
  }

  if (input.imageUrl) schema.image = input.imageUrl
  if (input.sku) schema.sku = input.sku
  if (input.brand) {
    schema.brand = { "@type": "Brand", name: input.brand }
  }
  if (input.category) schema.category = input.category

  if (input.rating && input.ratingCount && input.ratingCount > 0) {
    schema.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: Number(input.rating.toFixed(1)),
      bestRating: 5,
      worstRating: 1,
      ratingCount: input.ratingCount,
    }
  }

  return schema
}

export function organizationJsonLd(): Record<string, unknown> {
  const base = siteUrl()
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "SERBADIGITAL.ID",
    url: base,
    logo: absoluteUrl(DEFAULT_OG_IMAGE_PATH),
    description:
      "Belanja kamera, drone, gadget, dan aksesori — mudah, aman, dan terpercaya di SERBADIGITAL.ID.",
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer service",
      availableLanguage: ["Indonesian", "English"],
    },
    sameAs: [],
  }
}

export function websiteSearchJsonLd(): Record<string, unknown> {
  const base = siteUrl()
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "SERBADIGITAL.ID",
    url: base,
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${base}/products?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  }
}

export function breadcrumbJsonLd(
  items: Array<{ name: string; url: string }>,
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: item.url,
    })),
  }
}
