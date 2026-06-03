import { Heading, Section, Text } from "react-email"
import React from "react"
import Layout from "../components/Layout"
import EmailButton from "../components/EmailButton"

interface PaymentReceivedProps {
  name?: string
  orderId?: string
  total?: number
  paymentMethod?: string
  trackOrderUrl?: string
}

function formatRupiah(n: number) {
  return `Rp ${n.toLocaleString("id-ID")}`
}

export default function PaymentReceived({
  name = "Pelanggan",
  orderId = "ORD-001",
  total = 0,
  paymentMethod = "Transfer Bank",
  trackOrderUrl = "https://serbadigitalid.com/profile/orders",
}: PaymentReceivedProps) {
  return (
    <Layout preview={`Pembayaran pesanan ${orderId} diterima`}>
      <Section style={successBanner}>
        <Text style={successIcon}>&#10003;</Text>
        <Text style={successText}>Pembayaran Diterima</Text>
      </Section>

      <Heading style={headingStyle}>Pembayaran Berhasil!</Heading>

      <Text style={textStyle}>
        Halo <strong>{name}</strong>,
      </Text>

      <Text style={textStyle}>
        Pembayaran untuk pesanan <strong>{orderId}</strong> sebesar{" "}
        <strong>{formatRupiah(total)}</strong> telah kami terima dan dikonfirmasi.
      </Text>

      <Section style={infoBox}>
        <Text style={infoRow}>
          <strong>No. Pesanan:</strong> {orderId}
        </Text>
        <Text style={infoRow}>
          <strong>Total Dibayar:</strong> {formatRupiah(total)}
        </Text>
        <Text style={infoRow}>
          <strong>Metode:</strong> {paymentMethod}
        </Text>
      </Section>

      <Text style={textStyle}>
        Pesanan Anda sedang kami proses dan akan segera dikirim. Anda akan
        menerima notifikasi saat pesanan dikirim.
      </Text>

      <Section style={buttonSection}>
        <EmailButton href={trackOrderUrl} variant="primary">
          Lacak Pesanan
        </EmailButton>
      </Section>
    </Layout>
  )
}

const successBanner: React.CSSProperties = {
  backgroundColor: "#ecfdf5",
  borderRadius: "8px",
  padding: "16px",
  textAlign: "center" as const,
  marginBottom: "20px",
}

const successIcon: React.CSSProperties = {
  fontSize: "28px",
  color: "#059669",
  margin: "0 0 4px 0",
}

const successText: React.CSSProperties = {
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

const infoBox: React.CSSProperties = {
  backgroundColor: "#f9fafb",
  borderRadius: "8px",
  padding: "16px",
  margin: "16px 0",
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
