import { Heading, Section, Text } from "react-email"
import React from "react"
import Layout from "../components/Layout"
import EmailButton from "../components/EmailButton"

interface WishlistRestockProps {
  name?: string
  productName?: string
  productUrl?: string
  productImageUrl?: string
  price?: number
  unsubscribeUrl?: string
}

function formatRupiah(n: number) {
  return `Rp ${n.toLocaleString("id-ID")}`
}

export default function WishlistRestock({
  name = "Pelanggan",
  productName = "Produk",
  productUrl = "https://serbadigitalid.com/products",
  price = 0,
  unsubscribeUrl = "#",
}: WishlistRestockProps) {
  return (
    <Layout preview={`${productName} tersedia kembali!`}>
      <Section style={restockBanner}>
        <Text style={bannerIcon}>&#128276;</Text>
        <Text style={bannerText}>Stok Tersedia!</Text>
      </Section>

      <Heading style={headingStyle}>Produk Favorit Anda Kembali!</Heading>

      <Text style={textStyle}>
        Halo <strong>{name}</strong>,
      </Text>

      <Text style={textStyle}>
        Kabar baik! <strong>{productName}</strong> yang ada di wishlist Anda
        sekarang tersedia kembali.
      </Text>

      {price > 0 && (
        <Section style={priceBox}>
          <Text style={productTitle}>{productName}</Text>
          <Text style={priceText}>{formatRupiah(price)}</Text>
        </Section>
      )}

      <Section style={buttonSection}>
        <EmailButton href={productUrl} variant="success">
          Beli Sekarang
        </EmailButton>
      </Section>

      <Text style={smallTextStyle}>
        Stok terbatas, segera dapatkan sebelum kehabisan lagi!
      </Text>

      <Text style={unsubStyle}>
        <a href={unsubscribeUrl} style={unsubLink}>Berhenti langganan</a> notifikasi restock
      </Text>
    </Layout>
  )
}

const restockBanner: React.CSSProperties = {
  backgroundColor: "#f0fdf4",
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
  color: "#16a34a",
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

const priceBox: React.CSSProperties = {
  backgroundColor: "#f9fafb",
  borderRadius: "8px",
  padding: "16px",
  margin: "16px 0",
  textAlign: "center" as const,
}

const productTitle: React.CSSProperties = {
  fontSize: "15px",
  fontWeight: 600,
  color: "#111827",
  margin: "0 0 4px 0",
}

const priceText: React.CSSProperties = {
  fontSize: "20px",
  fontWeight: 700,
  color: "#111827",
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
