import type { AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime"
import { openInvoicePdf } from "@/lib/invoiceDownload"

export type OrderStatus = "pending" | "processing" | "shipped" | "completed" | "cancelled"

export type OrderAction = {
  label: string
  disabled?: boolean
  onClick?: () => void
  href?: string
  external?: boolean
  download?: boolean
  variant?: "primary" | "secondary" | "danger"
}

export type OrderActionConfig = {
  primary: OrderAction
  secondary?: OrderAction
}

type OrderLike = {
  id: string
  status?: string | null
  tracking_url?: string | null
}

const openExternal = (url: string) => {
  const next = url.trim()
  if (!next) return
  window.open(next, "_blank", "noopener,noreferrer")
}

export function getOrderAction(order: OrderLike, router: AppRouterInstance): OrderActionConfig {
  const status = (order.status || "pending") as OrderStatus
  const detailHref = `/orders/${order.id}`
  const trackingUrl = (order.tracking_url || "").trim()
  const trackingDisabled = !trackingUrl

  switch (status) {
    case "pending":
      return {
        primary: {
          label: "Bayar Sekarang",
          variant: "primary",
          onClick: () => router.push(detailHref),
        },
      }

    case "processing":
      if (!trackingDisabled) {
        return {
          primary: {
            label: "Cek Resi",
            variant: "primary",
            onClick: () => openExternal(trackingUrl),
          },
        }
      }
      return {
        primary: {
          label: "Lihat Status Pembayaran",
          variant: "primary",
          onClick: () => router.push(detailHref),
        },
      }

    case "shipped":
      return {
        primary: {
          label: "Cek Resi",
          variant: "primary",
          disabled: trackingDisabled,
          onClick: trackingDisabled ? undefined : () => openExternal(trackingUrl),
        },
      }

    case "completed":
      return {
        primary: {
          label: "Cek Resi",
          variant: "primary",
          disabled: trackingDisabled,
          onClick: trackingDisabled ? undefined : () => openExternal(trackingUrl),
        },
        secondary: {
          label: "Unduh Invoice",
          variant: "secondary",
          onClick: () => {
            router.replace("/orders?from=invoice")
            void openInvoicePdf(order.id)
          },
        },
      }

    case "cancelled":
      return {
        primary: {
          label: "Lihat Detail (Dibatalkan)",
          variant: "secondary",
          onClick: () => router.push(detailHref),
        },
      }

    default:
      return {
        primary: {
          label: "Lihat Detail",
          variant: "secondary",
          onClick: () => router.push(detailHref),
        },
      }
  }
}
