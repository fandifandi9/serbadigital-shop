import type { EmailSender } from "./config"

export type EmailPriority = "high" | "normal" | "low"

export type EmailTemplateName =
  | "verify-email"
  | "forgot-password"
  | "welcome"
  | "login-notification"
  | "order-confirmation"
  | "payment-received"
  | "order-shipped"
  | "order-delivered"
  | "payment-reminder"
  | "refund-notification"
  | "wishlist-restock"
  | "abandoned-cart"
  | "promo-campaign"
  | "voucher-email"
  | "newsletter"

export interface EmailPayload {
  to: string
  subject: string
  template: EmailTemplateName
  templateData: Record<string, unknown>
  from?: EmailSender
  priority?: EmailPriority
  userId?: string
  scheduledAt?: Date
  tags?: { name: string; value: string }[]
}

export interface EmailQueueRecord {
  id: string
  to: string
  subject: string
  template: EmailTemplateName
  template_data: Record<string, unknown>
  from_sender: EmailSender
  status: "pending" | "processing" | "sent" | "failed" | "cancelled"
  priority: EmailPriority
  attempts: number
  max_retries: number
  last_error: string
  scheduled_at: string
  sent_at: string
  resend_id: string
  user_id: string
  created: string
  updated: string
}

export interface EmailLogRecord {
  id: string
  resend_id: string
  to: string
  subject: string
  template: EmailTemplateName
  status: "sent" | "delivered" | "opened" | "clicked" | "bounced" | "complained"
  user_id: string
  metadata: Record<string, unknown>
  created: string
}

export interface VerifyEmailData {
  name: string
  verifyUrl: string
  expiresIn: string
}

export interface ForgotPasswordData {
  name: string
  resetUrl: string
  expiresIn: string
}

export interface WelcomeEmailData {
  name: string
  loginUrl: string
}

export interface OrderConfirmationData {
  name: string
  orderId: string
  orderDate: string
  items: {
    name: string
    quantity: number
    price: number
    imageUrl?: string
  }[]
  subtotal: number
  shippingCost: number
  discount: number
  total: number
  paymentMethod: string
  shippingAddress: string
  trackOrderUrl: string
}

export interface PaymentReminderData {
  name: string
  orderId: string
  total: number
  bankName: string
  accountNumber: string
  accountHolder: string
  uniqueCode: string
  expiresAt: string
  payUrl: string
}
