import { sendEmail } from "./emailService"
import { queueEmail } from "./emailQueue"
import { EMAIL_CONFIG } from "../config"
import type { SendResult } from "./emailService"

interface OrderEmailContext {
  userId: string
  userEmail: string
  userName: string
  orderId: string
}

/**
 * Send order confirmation email after checkout.
 */
export async function sendOrderConfirmationEmail(
  ctx: OrderEmailContext,
  orderData: {
    orderDate: string
    items: { name: string; quantity: number; price: number; imageUrl?: string; variant?: string }[]
    subtotal: number
    shippingCost: number
    discount: number
    total: number
    paymentMethod: string
    shippingAddress: string
  },
): Promise<SendResult> {
  return sendEmail({
    to: ctx.userEmail,
    subject: `Pesanan ${ctx.orderId} - Konfirmasi`,
    template: "order-confirmation",
    templateData: {
      name: ctx.userName,
      orderId: ctx.orderId,
      orderDate: orderData.orderDate,
      items: orderData.items,
      subtotal: orderData.subtotal,
      shippingCost: orderData.shippingCost,
      discount: orderData.discount,
      total: orderData.total,
      paymentMethod: orderData.paymentMethod,
      shippingAddress: orderData.shippingAddress,
      trackOrderUrl: `${EMAIL_CONFIG.appUrl}/profile/orders`,
    },
    from: "noreply",
    priority: "high",
    userId: ctx.userId,
  })
}

/**
 * Send payment received confirmation.
 */
export async function sendPaymentReceivedEmail(
  ctx: OrderEmailContext,
  total: number,
  paymentMethod: string,
): Promise<string | null> {
  return queueEmail({
    to: ctx.userEmail,
    subject: `Pembayaran Diterima - ${ctx.orderId}`,
    template: "payment-received",
    templateData: {
      name: ctx.userName,
      orderId: ctx.orderId,
      total,
      paymentMethod,
      trackOrderUrl: `${EMAIL_CONFIG.appUrl}/profile/orders`,
    },
    from: "noreply",
    priority: "high",
    userId: ctx.userId,
  })
}

/**
 * Send order shipped notification.
 */
export async function sendOrderShippedEmail(
  ctx: OrderEmailContext,
  shipping: {
    courierName?: string
    trackingNumber?: string
    trackingUrl?: string
    estimatedDelivery?: string
  },
): Promise<string | null> {
  return queueEmail({
    to: ctx.userEmail,
    subject: `Pesanan ${ctx.orderId} Dikirim!`,
    template: "order-shipped",
    templateData: {
      name: ctx.userName,
      orderId: ctx.orderId,
      courierName: shipping.courierName || "",
      trackingNumber: shipping.trackingNumber || "",
      trackingUrl: shipping.trackingUrl || "",
      estimatedDelivery: shipping.estimatedDelivery || "",
      trackOrderUrl: `${EMAIL_CONFIG.appUrl}/profile/orders`,
    },
    from: "noreply",
    userId: ctx.userId,
  })
}

/**
 * Send order delivered notification.
 */
export async function sendOrderDeliveredEmail(ctx: OrderEmailContext): Promise<string | null> {
  return queueEmail({
    to: ctx.userEmail,
    subject: `Pesanan ${ctx.orderId} Telah Sampai`,
    template: "order-delivered",
    templateData: {
      name: ctx.userName,
      orderId: ctx.orderId,
      reviewUrl: `${EMAIL_CONFIG.appUrl}/profile/orders`,
    },
    from: "noreply",
    userId: ctx.userId,
  })
}

/**
 * Send payment reminder for pending orders.
 */
export async function sendPaymentReminderEmail(
  ctx: OrderEmailContext,
  payment: {
    total: number
    bankName?: string
    accountNumber?: string
    accountHolder?: string
    uniqueCode?: string
    expiresAt?: string
  },
): Promise<string | null> {
  return queueEmail({
    to: ctx.userEmail,
    subject: `Segera Bayar - Pesanan ${ctx.orderId}`,
    template: "payment-reminder",
    templateData: {
      name: ctx.userName,
      orderId: ctx.orderId,
      total: payment.total,
      bankName: payment.bankName || "",
      accountNumber: payment.accountNumber || "",
      accountHolder: payment.accountHolder || "",
      uniqueCode: payment.uniqueCode || "",
      expiresAt: payment.expiresAt || "",
      payUrl: `${EMAIL_CONFIG.appUrl}/profile/orders`,
    },
    from: "noreply",
    userId: ctx.userId,
  })
}

/**
 * Send refund notification.
 */
export async function sendRefundEmail(
  ctx: OrderEmailContext,
  refundAmount: number,
  reason: string,
): Promise<string | null> {
  return queueEmail({
    to: ctx.userEmail,
    subject: `Refund Diproses - ${ctx.orderId}`,
    template: "refund-notification",
    templateData: {
      name: ctx.userName,
      orderId: ctx.orderId,
      refundAmount,
      reason,
      contactUrl: `${EMAIL_CONFIG.appUrl}/contact`,
    },
    from: "noreply",
    userId: ctx.userId,
  })
}
