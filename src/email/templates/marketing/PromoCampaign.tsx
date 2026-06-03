import { Heading, Img, Section, Text } from "react-email"
import React from "react"
import Layout from "../components/Layout"
import EmailButton from "../components/EmailButton"

interface PromoCampaignProps {
  name?: string
  title?: string
  description?: string
  ctaText?: string
  ctaUrl?: string
  bannerUrl?: string
  unsubscribeUrl?: string
}

export default function PromoCampaign({
  name = "Pelanggan",
  title = "Promo Spesial",
  description = "Dapatkan penawaran terbaik dari SERBADIGITAL!",
  ctaText = "Lihat Promo",
  ctaUrl = "https://serbadigitalid.com/products",
  bannerUrl = "",
  unsubscribeUrl = "#",
}: PromoCampaignProps) {
  return (
    <Layout preview={title}>
      {bannerUrl && (
        <Img
          src={bannerUrl}
          alt={title}
          width="100%"
          style={bannerStyle}
        />
      )}

      <Heading style={headingStyle}>{title}</Heading>

      <Text style={textStyle}>
        Halo <strong>{name}</strong>,
      </Text>

      <Text style={textStyle}>{description}</Text>

      <Section style={buttonSection}>
        <EmailButton href={ctaUrl} variant="primary">
          {ctaText}
        </EmailButton>
      </Section>

      <Text style={unsubStyle}>
        <a href={unsubscribeUrl} style={unsubLink}>Berhenti langganan</a> email promo
      </Text>
    </Layout>
  )
}

const bannerStyle: React.CSSProperties = {
  borderRadius: "8px",
  marginBottom: "20px",
  maxWidth: "100%",
}

const headingStyle: React.CSSProperties = {
  color: "#111827",
  fontSize: "24px",
  fontWeight: 700,
  margin: "0 0 16px 0",
}

const textStyle: React.CSSProperties = {
  color: "#374151",
  fontSize: "15px",
  lineHeight: "24px",
  margin: "0 0 12px 0",
}

const buttonSection: React.CSSProperties = {
  textAlign: "center" as const,
  margin: "28px 0",
}

const unsubStyle: React.CSSProperties = {
  color: "#d1d5db",
  fontSize: "11px",
  textAlign: "center" as const,
  marginTop: "16px",
}

const unsubLink: React.CSSProperties = {
  color: "#9ca3af",
  textDecoration: "underline",
}
