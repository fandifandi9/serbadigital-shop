import {
  Body,
  Container,
  Font,
  Head,
  Hr,
  Html,
  Img,
  Link,
  Preview,
  Section,
  Text,
} from "react-email"
import React from "react"

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://serbadigitalid.com"
const APP_NAME = process.env.EMAIL_FROM_NAME || "SERBADIGITAL"

interface LayoutProps {
  preview: string
  children: React.ReactNode
}

export default function Layout({ preview, children }: LayoutProps) {
  return (
    <Html lang="id">
      <Head>
        <Font
          fontFamily="Inter"
          fallbackFontFamily="Helvetica"
          webFont={{
            url: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap",
            format: "woff2",
          }}
        />
      </Head>
      <Preview>{preview}</Preview>
      <Body style={bodyStyle}>
        <Container style={containerStyle}>
          {/* Header */}
          <Section style={headerStyle}>
            <Link href={APP_URL} style={{ textDecoration: "none" }}>
              <Text style={logoTextStyle}>{APP_NAME}</Text>
            </Link>
          </Section>

          {/* Content */}
          <Section style={contentStyle}>
            {children}
          </Section>

          {/* Footer */}
          <Hr style={hrStyle} />
          <Section style={footerStyle}>
            <Text style={footerTextStyle}>
              &copy; {new Date().getFullYear()} {APP_NAME}. All rights reserved.
            </Text>
            <Text style={footerTextStyle}>
              <Link href={`${APP_URL}/products`} style={footerLinkStyle}>Produk</Link>
              {" · "}
              <Link href={`${APP_URL}/about`} style={footerLinkStyle}>Tentang</Link>
              {" · "}
              <Link href={`${APP_URL}/contact`} style={footerLinkStyle}>Kontak</Link>
            </Text>
            <Text style={footerSmallStyle}>
              Email ini dikirim oleh {APP_NAME}. Jika ada pertanyaan, hubungi{" "}
              <Link href={`mailto:${process.env.EMAIL_SUPPORT || "support@serbadigitalid.com"}`} style={footerLinkStyle}>
                support
              </Link>.
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  )
}

const bodyStyle: React.CSSProperties = {
  backgroundColor: "#f4f4f5",
  fontFamily: "'Inter', 'Helvetica Neue', Helvetica, Arial, sans-serif",
  margin: 0,
  padding: 0,
}

const containerStyle: React.CSSProperties = {
  maxWidth: "600px",
  margin: "0 auto",
  backgroundColor: "#ffffff",
  borderRadius: "12px",
  overflow: "hidden",
  marginTop: "40px",
  marginBottom: "40px",
  boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
}

const headerStyle: React.CSSProperties = {
  backgroundColor: "#111827",
  padding: "24px 32px",
  textAlign: "center" as const,
}

const logoTextStyle: React.CSSProperties = {
  color: "#ffffff",
  fontSize: "22px",
  fontWeight: 700,
  letterSpacing: "2px",
  margin: 0,
}

const contentStyle: React.CSSProperties = {
  padding: "32px",
}

const hrStyle: React.CSSProperties = {
  borderColor: "#e5e7eb",
  margin: "0 32px",
}

const footerStyle: React.CSSProperties = {
  padding: "24px 32px",
  textAlign: "center" as const,
}

const footerTextStyle: React.CSSProperties = {
  color: "#9ca3af",
  fontSize: "13px",
  lineHeight: "20px",
  margin: "4px 0",
}

const footerLinkStyle: React.CSSProperties = {
  color: "#6b7280",
  textDecoration: "underline",
}

const footerSmallStyle: React.CSSProperties = {
  color: "#d1d5db",
  fontSize: "11px",
  lineHeight: "16px",
  marginTop: "12px",
}
