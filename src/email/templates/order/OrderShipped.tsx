import { Heading, Section, Text } from "react-email"
import React from "react"
import Layout from "../components/Layout"
import EmailButton from "../components/EmailButton"

interface OrderShippedProps {
  name?: string
  orderId?: string
  courierName?: string
  trackingNumber?: string
  trackingUrl?: string
  estimatedDelivery?: string
  trackOrderUrl?: string
}

export default function OrderShipped({
  name = "Pelanggan",
  orderId = "ORD-001",
  courierName = "",
  trackingNumber = "",
  trackingUrl = "",
  estimatedDelivery = "",
  trackOrderUrl = "https://serbadigitalid.com/profile/orders",
}: OrderShippedProps) {
  return (
    <Layout preview={`Pesanan ${orderId} sedang dikirim!`}>
      <Section style={shippingBanner}>
        <Text style={bannerIcon}>&#128666;</Text>
        <Text style={bannerText}>Pesanan Sedang Dikirim</Text>
      </Section>

      <Heading style={headingStyle}>Pesanan Dalam Pengiriman!</Heading>

      <Text style={textStyle}>
        Halo <strong>{name}</strong>,
      </Text>

      <Text style={textStyle}>
        Kabar baik! Pesanan <strong>{orderId}</strong> telah dikirim dan sedang dalam
        perjalanan menuju alamat Anda.
      </Text>

      {(courierName || trackingNumber) && (
        <Section style={infoBox}>
          {courierName && (
            <Text style={infoRow}>
              <strong>Kurir:</strong> {courierName}
            </Text>
          )}
          {trackingNumber && (
            <Text style={infoRow}>
              <strong>No. Resi:</strong> {trackingNumber}
            </Text>
          )}
          {estimatedDelivery && (
            <Text style={infoRow}>
              <strong>Estimasi Tiba:</strong> {estimatedDelivery}
            </Text>
          )}
        </Section>
      )}

      <Section style={buttonSection}>
        {trackingUrl ? (
          <EmailButton href={trackingUrl} variant="primary">
            Lacak Pengiriman
          </EmailButton>
        ) : (
          <EmailButton href={trackOrderUrl} variant="primary">
            Lihat Detail Pesanan
          </EmailButton>
        )}
      </Section>

      <Text style={smallTextStyle}>
        Pastikan ada yang menerima paket di alamat pengiriman. Hubungi kami jika ada pertanyaan.
      </Text>
    </Layout>
  )
}

const shippingBanner: React.CSSProperties = {
  backgroundColor: "#eff6ff",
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
  color: "#2563eb",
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

const infoBox: React.CSSProperties = {
  backgroundColor: "#f9fafb",
  borderRadius: "8px",
  padding: "16px",
  margin: "16px 0",
  border: "1px dashed #d1d5db",
}

const infoRow: React.CSSProperties = {
  color: "#374151",
  fontSize: "14px",
  lineHeight: "22px",
  margin: "4px 0",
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
