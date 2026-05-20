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
      ],
    },
    sitemap: `${base}/sitemap.xml`,
    host: base,
  }
}
