import { Heading, Section, Text } from "react-email"
import React from "react"
import Layout from "../components/Layout"
import EmailButton from "../components/EmailButton"

interface WelcomeProps {
  name?: string
  loginUrl?: string
}

export default function Welcome({
  name = "Pelanggan",
  loginUrl = "https://serbadigitalid.com",
}: WelcomeProps) {
  return (
    <Layout preview={`Selamat datang di SERBADIGITAL, ${name}!`}>
      <Heading style={headingStyle}>Selamat Datang!</Heading>

      <Text style={textStyle}>
        Halo <strong>{name}</strong>,
      </Text>

      <Text style={textStyle}>
        Email Anda telah berhasil diverifikasi. Akun SERBADIGITAL Anda sekarang aktif
        dan siap digunakan.
      </Text>

      <Text style={textStyle}>Berikut yang bisa Anda lakukan:</Text>

      <Text style={listStyle}>
        &#x2713; Jelajahi produk berkualitas<br />
        &#x2713; Dapatkan voucher eksklusif<br />
        &#x2713; Lacak pesanan dengan mudah<br />
        &#x2713; Simpan produk favorit di wishlist
      </Text>

      <Section style={buttonSection}>
        <EmailButton href={loginUrl} variant="success">
          Mulai Belanja
        </EmailButton>
      </Section>

      <Text style={smallTextStyle}>
        Ada pertanyaan? Balas email ini atau hubungi kami via WhatsApp.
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

const listStyle: React.CSSProperties = {
  color: "#374151",
  fontSize: "15px",
  lineHeight: "28px",
  margin: "0 0 8px 0",
  paddingLeft: "8px",
}

const buttonSection: React.CSSProperties = {
  textAlign: "center" as const,
  margin: "28px 0",
}

const smallTextStyle: React.CSSProperties = {
  color: "#6b7280",
  fontSize: "13px",
  lineHeight: "20px",
  margin: "0 0 8px 0",
}
