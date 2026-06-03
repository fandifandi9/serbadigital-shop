import { Heading, Hr, Section, Text } from "react-email"
import React from "react"
import Layout from "../components/Layout"
import EmailButton from "../components/EmailButton"
import OrderTable, { type OrderItem } from "../components/OrderTable"

interface OrderConfirmationProps {
  name?: string
  orderId?: string
  orderDate?: string
  items?: OrderItem[]
  subtotal?: number
  shippingCost?: number
  discount?: number
  total?: number
  paymentMethod?: string
  shippingAddress?: string
  trackOrderUrl?: string
}

export default function OrderConfirmation({
  name = "Pelanggan",
  orderId = "ORD-001",
  orderDate = "26 Mei 2026",
  items = [],
  subtotal = 0,
  shippingCost = 0,
  discount = 0,
  total = 0,
  paymentMethod = "Transfer Bank",
  shippingAddress = "",
  trackOrderUrl = "https://serbadigitalid.com/profile/orders",
}: OrderConfirmationProps) {
  return (
    <Layout preview={`Pesanan ${orderId} berhasil dibuat`}>
      <Heading style={headingStyle}>Pesanan Diterima!</Heading>

      <Text style={textStyle}>
        Halo <strong>{name}</strong>,
      </Text>

      <Text style={textStyle}>
        Terima kasih! Pesanan Anda telah berhasil dibuat. Berikut detail pesanan:
      </Text>

      {/* Order Info */}
      <Section style={infoBox}>
        <Text style={infoRow}>
          <strong>No. Pesanan:</strong> {orderId}
        </Text>
        <Text style={infoRow}>
          <strong>Tanggal:</strong> {orderDate}
        </Text>
        <Text style={infoRow}>
          <strong>Pembayaran:</strong> {paymentMethod}
        </Text>
      </Section>

      {/* Items */}
      {items.length > 0 && (
        <OrderTable
          items={items}
          subtotal={subtotal}
          shippingCost={shippingCost}
          discount={discount}
          total={total}
        />
      )}

      {/* Shipping Address */}
      {shippingAddress && (
        <>
          <Hr style={hrStyle} />
          <Text style={labelStyle}>Alamat Pengiriman:</Text>
          <Text style={addressStyle}>{shippingAddress}</Text>
        </>
      )}

      <Section style={buttonSection}>
        <EmailButton href={trackOrderUrl} variant="primary">
          Lacak Pesanan
        </EmailButton>
      </Section>

      <Text style={smallTextStyle}>
        Kami akan mengirim notifikasi saat status pesanan Anda berubah.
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

const hrStyle: React.CSSProperties = {
  borderColor: "#e5e7eb",
  margin: "20px 0",
}

const labelStyle: React.CSSProperties = {
  color: "#6b7280",
  fontSize: "12px",
  fontWeight: 600,
  textTransform: "uppercase" as const,
  letterSpacing: "0.5px",
  margin: "0 0 4px 0",
}

const addressStyle: React.CSSProperties = {
  color: "#374151",
  fontSize: "14px",
  lineHeight: "22px",
  margin: "0 0 16px 0",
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
