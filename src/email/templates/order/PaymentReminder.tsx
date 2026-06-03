import { Heading, Section, Text } from "react-email"
import React from "react"
import Layout from "../components/Layout"
import EmailButton from "../components/EmailButton"

interface PaymentReminderProps {
  name?: string
  orderId?: string
  total?: number
  bankName?: string
  accountNumber?: string
  accountHolder?: string
  uniqueCode?: string
  expiresAt?: string
  payUrl?: string
}

function formatRupiah(n: number) {
  return `Rp ${n.toLocaleString("id-ID")}`
}

export default function PaymentReminder({
  name = "Pelanggan",
  orderId = "ORD-001",
  total = 0,
  bankName = "",
  accountNumber = "",
  accountHolder = "",
  uniqueCode = "",
  expiresAt = "",
  payUrl = "https://serbadigitalid.com/profile/orders",
}: PaymentReminderProps) {
  return (
    <Layout preview={`Segera selesaikan pembayaran pesanan ${orderId}`}>
      <Section style={warningBanner}>
        <Text style={bannerIcon}>&#9888;&#65039;</Text>
        <Text style={bannerText}>Menunggu Pembayaran</Text>
      </Section>

      <Heading style={headingStyle}>Selesaikan Pembayaran</Heading>

      <Text style={textStyle}>
        Halo <strong>{name}</strong>,
      </Text>

      <Text style={textStyle}>
        Pesanan <strong>{orderId}</strong> masih menunggu pembayaran. Segera selesaikan
        pembayaran agar pesanan dapat kami proses.
      </Text>

      {bankName && (
        <Section style={bankInfoBox}>
          <Text style={bankLabel}>Transfer ke:</Text>
          <Text style={bankName_}>{bankName}</Text>
          <Text style={accountNum}>{accountNumber}</Text>
          <Text style={accountHolderStyle}>a.n. {accountHolder}</Text>
          <Text style={totalAmount}>
            Total: <strong>{formatRupiah(total)}</strong>
            {uniqueCode ? <span style={{ color: "#dc2626" }}> (kode unik: {uniqueCode})</span> : null}
          </Text>
        </Section>
      )}

      {expiresAt && (
        <Text style={warningText}>
          &#9200; Batas waktu pembayaran: <strong>{expiresAt}</strong>
        </Text>
      )}

      <Section style={buttonSection}>
        <EmailButton href={payUrl} variant="danger">
          Bayar Sekarang
        </EmailButton>
      </Section>

      <Text style={smallTextStyle}>
        Pesanan akan otomatis dibatalkan jika tidak dibayar sebelum batas waktu.
      </Text>
    </Layout>
  )
}

const warningBanner: React.CSSProperties = {
  backgroundColor: "#fffbeb",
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
  color: "#d97706",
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

const bankInfoBox: React.CSSProperties = {
  backgroundColor: "#f9fafb",
  borderRadius: "8px",
  border: "1px dashed #d1d5db",
  padding: "20px",
  margin: "16px 0",
  textAlign: "center" as const,
}

const bankLabel: React.CSSProperties = {
  fontSize: "12px",
  color: "#6b7280",
  textTransform: "uppercase" as const,
  letterSpacing: "0.5px",
  margin: "0 0 8px 0",
}

const bankName_: React.CSSProperties = {
  fontSize: "16px",
  fontWeight: 700,
  color: "#111827",
  margin: "0 0 4px 0",
}

const accountNum: React.CSSProperties = {
  fontSize: "20px",
  fontWeight: 700,
  color: "#111827",
  letterSpacing: "1px",
  margin: "0 0 4px 0",
}

const accountHolderStyle: React.CSSProperties = {
  fontSize: "13px",
  color: "#6b7280",
  margin: "0 0 12px 0",
}

const totalAmount: React.CSSProperties = {
  fontSize: "14px",
  color: "#374151",
  margin: "8px 0 0 0",
}

const warningText: React.CSSProperties = {
  color: "#d97706",
  fontSize: "14px",
  fontWeight: 500,
  margin: "12px 0",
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
