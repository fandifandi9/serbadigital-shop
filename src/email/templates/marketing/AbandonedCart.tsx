import { Heading, Section, Text } from "react-email"
import React from "react"
import Layout from "../components/Layout"
import EmailButton from "../components/EmailButton"

interface AbandonedCartProps {
  name?: string
  itemCount?: number
  cartUrl?: string
  unsubscribeUrl?: string
}

export default function AbandonedCart({
  name = "Pelanggan",
  itemCount = 0,
  cartUrl = "https://serbadigitalid.com/cart",
  unsubscribeUrl = "#",
}: AbandonedCartProps) {
  return (
    <Layout preview="Ada barang menunggu di keranjang Anda!">
      <Heading style={headingStyle}>Keranjang Anda Menunggu!</Heading>

      <Text style={textStyle}>
        Halo <strong>{name}</strong>,
      </Text>

      <Text style={textStyle}>
        Anda memiliki <strong>{itemCount} produk</strong> di keranjang belanja yang
        belum di-checkout. Jangan sampai kehabisan!
      </Text>

      <Section style={reminderBox}>
        <Text style={reminderIcon}>&#128722;</Text>
        <Text style={reminderText}>
          {itemCount} produk menunggu di keranjang Anda
        </Text>
      </Section>

      <Section style={buttonSection}>
        <EmailButton href={cartUrl} variant="primary">
          Lanjutkan Belanja
        </EmailButton>
      </Section>

      <Text style={smallTextStyle}>
        Stok produk terbatas dan harga dapat berubah sewaktu-waktu.
      </Text>

      <Text style={unsubStyle}>
        <a href={unsubscribeUrl} style={unsubLink}>Berhenti langganan</a> email pengingat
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

const reminderBox: React.CSSProperties = {
  backgroundColor: "#fef3c7",
  borderRadius: "8px",
  padding: "20px",
  margin: "20px 0",
  textAlign: "center" as const,
}

const reminderIcon: React.CSSProperties = {
  fontSize: "32px",
  margin: "0 0 8px 0",
}

const reminderText: React.CSSProperties = {
  fontSize: "15px",
  fontWeight: 600,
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
