import type { MetadataRoute } from "next"
import { siteUrl } from "@/lib/siteBrand"

export default function robots(): MetadataRoute.Robots {
  const base = siteUrl()

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin/",
        "/api/",
        "/checkout",
        "/cart",
        "/orders",
        "/orders/",
        "/profile",
        "/profile/",
        "/print/",
        "/login",
        "/register",
        "/b2b/catalog",
        "/b2b/pending",
        "/b2b/apply",
        "/verify-email",
        "/verify-pending",
        "/forgot-password",
        "/reset-password",
      ],
    },
    sitemap: `${base}/sitemap.xml`,
    host: base,
  }
}
