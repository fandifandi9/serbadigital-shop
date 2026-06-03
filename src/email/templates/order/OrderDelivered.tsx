import { Heading, Section, Text } from "react-email"
import React from "react"
import Layout from "../components/Layout"
import EmailButton from "../components/EmailButton"

interface OrderDeliveredProps {
  name?: string
  orderId?: string
  reviewUrl?: string
}

export default function OrderDelivered({
  name = "Pelanggan",
  orderId = "ORD-001",
  reviewUrl = "https://serbadigitalid.com/profile/orders",
}: OrderDeliveredProps) {
  return (
    <Layout preview={`Pesanan ${orderId} telah sampai!`}>
      <Section style={deliveredBanner}>
        <Text style={bannerIcon}>&#127881;</Text>
        <Text style={bannerText}>Pesanan Telah Sampai</Text>
      </Section>

      <Heading style={headingStyle}>Pesanan Sampai!</Heading>

      <Text style={textStyle}>
        Halo <strong>{name}</strong>,
      </Text>

      <Text style={textStyle}>
        Pesanan <strong>{orderId}</strong> telah sampai di tujuan. Kami harap Anda
        puas dengan produk yang diterima!
      </Text>

      <Text style={textStyle}>
        Jika ada masalah dengan pesanan, silakan hubungi kami dalam waktu 3 hari
        setelah penerimaan.
      </Text>

      <Section style={buttonSection}>
        <EmailButton href={reviewUrl} variant="success">
          Beri Ulasan
        </EmailButton>
      </Section>

      <Text style={smallTextStyle}>
        Ulasan Anda membantu pembeli lain dan membantu kami meningkatkan layanan.
        Terima kasih telah berbelanja di SERBADIGITAL!
      </Text>
    </Layout>
  )
}

const deliveredBanner: React.CSSProperties = {
  backgroundColor: "#ecfdf5",
  borderRadius: "8px",
  padding: "16px",
  textAlign: "center" as const,
  marginBottom: "20px",
}

const bannerIcon: React.CSSProperties = {
  fontSize: "28px",
  margin: "0 0 4px 0",
}

const bannerText: React.CSSProperties = {
  fontSize: "14px",
  fontWeight: 600,
  color: "#059669",
  margin: 0,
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
  margin: "24px 0",
}

const smallTextStyle: React.CSSProperties = {
  color: "#6b7280",
  fontSize: "13px",
  lineHeight: "20px",
  margin: 0,
}
