import { Heading, Section, Text } from "react-email"
import React from "react"
import Layout from "../components/Layout"
import EmailButton from "../components/EmailButton"

interface VerifyEmailProps {
  name?: string
  verifyUrl?: string
  expiresIn?: string
}

export default function VerifyEmail({
  name = "Pelanggan",
  verifyUrl = "https://serbadigitalid.com/verify?token=xxx",
  expiresIn = "24 jam",
}: VerifyEmailProps) {
  return (
    <Layout preview={`Verifikasi email Anda untuk akun ${name}`}>
      <Heading style={headingStyle}>Verifikasi Email Anda</Heading>

      <Text style={textStyle}>
        Halo <strong>{name}</strong>,
      </Text>

      <Text style={textStyle}>
        Terima kasih telah mendaftar di SERBADIGITAL. Silakan klik tombol di bawah untuk
        memverifikasi alamat email Anda dan mengaktifkan akun.
      </Text>

      <Section style={buttonSection}>
        <EmailButton href={verifyUrl} variant="primary">
          Verifikasi Email
        </EmailButton>
      </Section>

      <Text style={smallTextStyle}>
        Link ini berlaku selama <strong>{expiresIn}</strong>. Jika Anda tidak mendaftar
        di SERBADIGITAL, abaikan email ini.
      </Text>

      <Text style={urlFallbackStyle}>
        Jika tombol tidak berfungsi, salin dan buka link berikut di browser:
      </Text>
      <Text style={urlStyle}>{verifyUrl}</Text>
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

const urlFallbackStyle: React.CSSProperties = {
  color: "#9ca3af",
  fontSize: "12px",
  lineHeight: "18px",
  margin: "16px 0 4px 0",
}

const urlStyle: React.CSSProperties = {
  color: "#2563eb",
  fontSize: "12px",
  lineHeight: "18px",
  wordBreak: "break-all" as const,
  margin: 0,
}
