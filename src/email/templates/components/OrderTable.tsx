import { Column, Img, Row, Section, Text } from "react-email"
import React from "react"

export interface OrderItem {
  name: string
  quantity: number
  price: number
  imageUrl?: string
  variant?: string
}

interface OrderTableProps {
  items: OrderItem[]
  subtotal: number
  shippingCost: number
  discount: number
  total: number
  currency?: string
}

function formatRupiah(n: number) {
  return `Rp ${n.toLocaleString("id-ID")}`
}

export default function OrderTable({
  items,
  subtotal,
  shippingCost,
  discount,
  total,
}: OrderTableProps) {
  return (
    <Section style={tableWrap}>
      {/* Header */}
      <Row style={headerRow}>
        <Column style={{ ...headerCell, width: "55%" }}>Produk</Column>
        <Column style={{ ...headerCell, width: "15%", textAlign: "center" as const }}>Qty</Column>
        <Column style={{ ...headerCell, width: "30%", textAlign: "right" as const }}>Harga</Column>
      </Row>

      {/* Items */}
      {items.map((item, i) => (
        <Row key={i} style={i % 2 === 0 ? itemRowEven : itemRowOdd}>
          <Column style={{ ...itemCell, width: "55%" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              {item.imageUrl ? (
                <Img
                  src={item.imageUrl}
                  alt={item.name}
                  width="40"
                  height="40"
                  style={itemImage}
                />
              ) : null}
              <div>
                <Text style={itemName}>{item.name}</Text>
                {item.variant ? <Text style={itemVariant}>{item.variant}</Text> : null}
              </div>
            </div>
          </Column>
          <Column style={{ ...itemCell, width: "15%", textAlign: "center" as const }}>
            <Text style={itemQty}>{item.quantity}</Text>
          </Column>
          <Column style={{ ...itemCell, width: "30%", textAlign: "right" as const }}>
            <Text style={itemPrice}>{formatRupiah(item.price * item.quantity)}</Text>
          </Column>
        </Row>
      ))}

      {/* Totals */}
      <Row style={totalRow}>
        <Column style={{ width: "70%" }}>
          <Text style={totalLabel}>Subtotal</Text>
        </Column>
        <Column style={{ width: "30%", textAlign: "right" as const }}>
          <Text style={totalValue}>{formatRupiah(subtotal)}</Text>
        </Column>
      </Row>

      {shippingCost > 0 && (
        <Row style={totalRow}>
          <Column style={{ width: "70%" }}>
            <Text style={totalLabel}>Ongkir</Text>
          </Column>
          <Column style={{ width: "30%", textAlign: "right" as const }}>
            <Text style={totalValue}>{formatRupiah(shippingCost)}</Text>
          </Column>
        </Row>
      )}

      {discount > 0 && (
        <Row style={totalRow}>
          <Column style={{ width: "70%" }}>
            <Text style={totalLabel}>Diskon</Text>
          </Column>
          <Column style={{ width: "30%", textAlign: "right" as const }}>
            <Text style={{ ...totalValue, color: "#059669" }}>-{formatRupiah(discount)}</Text>
          </Column>
        </Row>
      )}

      <Row style={grandTotalRow}>
        <Column style={{ width: "70%" }}>
          <Text style={grandTotalLabel}>Total</Text>
        </Column>
        <Column style={{ width: "30%", textAlign: "right" as const }}>
          <Text style={grandTotalValue}>{formatRupiah(total)}</Text>
        </Column>
      </Row>
    </Section>
  )
}

const tableWrap: React.CSSProperties = {
  border: "1px solid #e5e7eb",
  borderRadius: "8px",
  overflow: "hidden",
  margin: "20px 0",
}

const headerRow: React.CSSProperties = {
  backgroundColor: "#f9fafb",
  borderBottom: "1px solid #e5e7eb",
}

const headerCell: React.CSSProperties = {
  padding: "10px 12px",
  fontSize: "11px",
  fontWeight: 600,
  color: "#6b7280",
  textTransform: "uppercase" as const,
  letterSpacing: "0.5px",
}

const itemRowEven: React.CSSProperties = {
  borderBottom: "1px solid #f3f4f6",
}

const itemRowOdd: React.CSSProperties = {
  backgroundColor: "#fafafa",
  borderBottom: "1px solid #f3f4f6",
}

const itemCell: React.CSSProperties = {
  padding: "10px 12px",
  verticalAlign: "middle" as const,
}

const itemImage: React.CSSProperties = {
  borderRadius: "6px",
  objectFit: "cover" as const,
}

const itemName: React.CSSProperties = {
  fontSize: "13px",
  fontWeight: 500,
  color: "#111827",
  margin: 0,
  lineHeight: "18px",
}

const itemVariant: React.CSSProperties = {
  fontSize: "11px",
  color: "#9ca3af",
  margin: "2px 0 0 0",
}

const itemQty: React.CSSProperties = {
  fontSize: "13px",
  color: "#374151",
  margin: 0,
}

const itemPrice: React.CSSProperties = {
  fontSize: "13px",
  fontWeight: 500,
  color: "#111827",
  margin: 0,
}

const totalRow: React.CSSProperties = {
  borderBottom: "1px solid #f3f4f6",
  padding: "0 12px",
}

const totalLabel: React.CSSProperties = {
  fontSize: "13px",
  color: "#6b7280",
  margin: "8px 0",
  paddingLeft: "12px",
}

const totalValue: React.CSSProperties = {
  fontSize: "13px",
  color: "#374151",
  margin: "8px 0",
  paddingRight: "12px",
}

const grandTotalRow: React.CSSProperties = {
  backgroundColor: "#111827",
  padding: "0 12px",
}

const grandTotalLabel: React.CSSProperties = {
  fontSize: "14px",
  fontWeight: 700,
  color: "#ffffff",
  margin: "12px 0",
  paddingLeft: "12px",
}

const grandTotalValue: React.CSSProperties = {
  fontSize: "14px",
  fontWeight: 700,
  color: "#ffffff",
  margin: "12px 0",
  paddingRight: "12px",
}
