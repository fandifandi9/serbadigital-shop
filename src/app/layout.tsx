import type { Metadata, Viewport } from "next"
import { Inter, Manrope } from "next/font/google"
import ClientRootLayout from "@/components/layout/ClientRootLayout"
import {
  BRAND_DESCRIPTION,
  BRAND_NAME,
  BRAND_SHORT,
  siteUrl,
} from "@/lib/siteBrand"
import { buildSocialImages } from "@/lib/seo"
import { organizationJsonLd, websiteSearchJsonLd } from "@/lib/seoJsonLd"
import "./globals.css"

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
  weight: ["400", "500", "600", "700", "800"],
})

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
  weight: ["600", "700", "800"],
})

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: BRAND_NAME,
  description: BRAND_DESCRIPTION,
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: BRAND_SHORT,
  },
  icons: {
    icon: [
      { url: "/api/favicon?size=32", type: "image/png", sizes: "32x32" },
      { url: "/api/favicon?size=192", type: "image/png", sizes: "192x192" },
    ],
    apple: [{ url: "/api/favicon?size=180", type: "image/png", sizes: "180x180" }],
    shortcut: ["/api/favicon?size=32"],
  },
  openGraph: {
    type: "website",
    locale: "id_ID",
    siteName: BRAND_NAME,
    title: BRAND_NAME,
    description: BRAND_DESCRIPTION,
    images: buildSocialImages(),
  },
  twitter: {
    card: "summary_large_image",
    title: BRAND_NAME,
    description: BRAND_DESCRIPTION,
    images: buildSocialImages().map((img) => img.url),
  },
  alternates: {
    canonical: siteUrl(),
  },
  formatDetection: {
    telephone: false,
  },
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#111827",
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${inter.variable} ${manrope.variable}`}>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd()) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteSearchJsonLd()) }}
        />
      </head>
      <body className="bg-white text-black antialiased">
        <ClientRootLayout>{children}</ClientRootLayout>
      </body>
    </html>
  )
}
