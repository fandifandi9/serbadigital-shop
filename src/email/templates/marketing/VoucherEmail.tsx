import { Heading, Section, Text } from "react-email"
import React from "react"
import Layout from "../components/Layout"
import EmailButton from "../components/EmailButton"

interface VoucherEmailProps {
  name?: string
  voucherCode?: string
  discountLabel?: string
  minPurchase?: string
  expiresAt?: string
  shopUrl?: string
  unsubscribeUrl?: string
}

export default function VoucherEmail({
  name = "Pelanggan",
  voucherCode = "HEMAT20",
  discountLabel = "Diskon 20%",
  minPurchase = "",
  expiresAt = "",
  shopUrl = "https://serbadigitalid.com/products",
  unsubscribeUrl = "#",
}: VoucherEmailProps) {
  return (
    <Layout preview={`Voucher ${discountLabel} untuk Anda!`}>
      <Heading style={headingStyle}>Voucher Spesial Untuk Anda!</Heading>

      <Text style={textStyle}>
        Halo <strong>{name}</strong>,
      </Text>

      <Text style={textStyle}>
        Kami punya voucher spesial untuk Anda. Gunakan kode di bawah saat checkout:
      </Text>

      <Section style={voucherBox}>
        <Text style={discountText}>{discountLabel}</Text>
        <Text style={codeText}>{voucherCode}</Text>
        {minPurchase && (
          <Text style={conditionText}>Min. belanja {minPurchase}</Text>
        )}
        {expiresAt && (
          <Text style={conditionText}>Berlaku sampai {expiresAt}</Text>
        )}
      </Section>

      <Section style={buttonSection}>
        <EmailButton href={shopUrl} variant="primary">
          Belanja Sekarang
        </EmailButton>
      </Section>

      <Text style={unsubStyle}>
        <a href={unsubscribeUrl} style={unsubLink}>Berhenti langganan</a> email promo
      </Text>
    </Layout>
  )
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

const voucherBox: React.CSSProperties = {
  backgroundColor: "#111827",
  borderRadius: "12px",
  padding: "28px",
  margin: "20px 0",
  textAlign: "center" as const,
}

const discountText: React.CSSProperties = {
  color: "#fbbf24",
  fontSize: "14px",
  fontWeight: 600,
  textTransform: "uppercase" as const,
  letterSpacing: "1px",
  margin: "0 0 8px 0",
}

const codeText: React.CSSProperties = {
  color: "#ffffff",
  fontSize: "28px",
  fontWeight: 700,
  letterSpacing: "3px",
  margin: "0 0 12px 0",
}

const conditionText: React.CSSProperties = {
  color: "#9ca3af",
  fontSize: "12px",
  margin: "4px 0 0 0",
}

const buttonSection: React.CSSProperties = {
  textAlign: "center" as const,
  margin: "24px 0",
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
