import { Heading, Section, Text } from "react-email"
import React from "react"
import Layout from "../components/Layout"
import EmailButton from "../components/EmailButton"

interface RefundNotificationProps {
  name?: string
  orderId?: string
  refundAmount?: number
  reason?: string
  contactUrl?: string
}

function formatRupiah(n: number) {
  return `Rp ${n.toLocaleString("id-ID")}`
}

export default function RefundNotification({
  name = "Pelanggan",
  orderId = "ORD-001",
  refundAmount = 0,
  reason = "",
  contactUrl = "https://serbadigitalid.com/contact",
}: RefundNotificationProps) {
  return (
    <Layout preview={`Refund pesanan ${orderId} diproses`}>
      <Heading style={headingStyle}>Refund Diproses</Heading>

      <Text style={textStyle}>
        Halo <strong>{name}</strong>,
      </Text>

      <Text style={textStyle}>
        Kami telah memproses pengembalian dana untuk pesanan <strong>{orderId}</strong>.
      </Text>

      <Section style={refundBox}>
        <Text style={refundLabel}>Jumlah Refund</Text>
        <Text style={refundAmount_}>{formatRupiah(refundAmount)}</Text>
        {reason && <Text style={refundReason}>Alasan: {reason}</Text>}
      </Section>

      <Text style={textStyle}>
        Dana akan dikembalikan ke rekening/metode pembayaran Anda dalam waktu 3-7 hari kerja,
        tergantung kebijakan bank/penyedia layanan pembayaran.
      </Text>

      <Section style={buttonSection}>
        <EmailButton href={contactUrl} variant="secondary">
          Hubungi Kami
        </EmailButton>
      </Section>

      <Text style={smallTextStyle}>
        Jika dana belum diterima setelah 7 hari kerja, silakan hubungi kami.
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

const refundBox: React.CSSProperties = {
  backgroundColor: "#fef3c7",
  borderRadius: "8px",
  padding: "20px",
  margin: "16px 0",
  textAlign: "center" as const,
}

const refundLabel: React.CSSProperties = {
  fontSize: "12px",
  color: "#92400e",
  textTransform: "uppercase" as const,
  letterSpacing: "0.5px",
  margin: "0 0 4px 0",
}

const refundAmount_: React.CSSProperties = {
  fontSize: "24px",
  fontWeight: 700,
  color: "#92400e",
  margin: "0 0 8px 0",
}

const refundReason: React.CSSProperties = {
  fontSize: "13px",
  color: "#92400e",
  margin: 0,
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
