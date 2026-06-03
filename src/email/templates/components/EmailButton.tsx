import { Button } from "react-email"
import React from "react"

interface EmailButtonProps {
  href: string
  children: React.ReactNode
  variant?: "primary" | "secondary" | "success" | "danger"
}

const variantStyles: Record<string, React.CSSProperties> = {
  primary: {
    backgroundColor: "#111827",
    color: "#ffffff",
  },
  secondary: {
    backgroundColor: "#f3f4f6",
    color: "#111827",
    border: "1px solid #d1d5db",
  },
  success: {
    backgroundColor: "#059669",
    color: "#ffffff",
  },
  danger: {
    backgroundColor: "#dc2626",
    color: "#ffffff",
  },
}

export default function EmailButton({ href, children, variant = "primary" }: EmailButtonProps) {
  return (
    <Button
      href={href}
      style={{
        ...baseStyle,
        ...variantStyles[variant],
      }}
    >
      {children}
    </Button>
  )
}

const baseStyle: React.CSSProperties = {
  display: "inline-block",
  borderRadius: "8px",
  fontSize: "14px",
  fontWeight: 600,
  textDecoration: "none",
  textAlign: "center" as const,
  padding: "12px 32px",
}
