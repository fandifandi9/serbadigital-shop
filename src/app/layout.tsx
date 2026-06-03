import type { Metadata, Viewport } from "next"
import { Inter, Manrope } from "next/font/google"
import ClientRootLayout from "@/components/layout/ClientRootLayout"
import {
  BRAND_DESCRIPTION,
  BRAND_ICON_PATH,
  BRAND_NAME,
  BRAND_SHORT,
  absoluteUrl,
  siteUrl,
} from "@/lib/siteBrand"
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
  title: {
    default: BRAND_NAME,
    template: `%s | ${BRAND_NAME}`,
  },
  description: BRAND_DESCRIPTION,
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: BRAND_SHORT,
  },
  icons: {
    icon: [{ url: "/api/favicon" }],
    apple: [{ url: "/api/favicon" }],
    shortcut: ["/api/favicon"],
  },
  openGraph: {
    type: "website",
    locale: "id_ID",
    siteName: BRAND_NAME,
    title: BRAND_NAME,
    description: BRAND_DESCRIPTION,
    images: [{ url: absoluteUrl(BRAND_ICON_PATH), alt: BRAND_NAME }],
  },
  twitter: {
    card: "summary_large_image",
    title: BRAND_NAME,
    description: BRAND_DESCRIPTION,
    images: [absoluteUrl(BRAND_ICON_PATH)],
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
