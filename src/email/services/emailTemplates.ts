import React from "react"
import type { EmailTemplateName } from "../types"

import VerifyEmail from "../templates/auth/VerifyEmail"
import ForgotPassword from "../templates/auth/ForgotPassword"
import Welcome from "../templates/auth/Welcome"

import OrderConfirmation from "../templates/order/OrderConfirmation"
import PaymentReceived from "../templates/order/PaymentReceived"
import OrderShipped from "../templates/order/OrderShipped"
import OrderDelivered from "../templates/order/OrderDelivered"
import PaymentReminder from "../templates/order/PaymentReminder"
import RefundNotification from "../templates/order/RefundNotification"

import PromoCampaign from "../templates/marketing/PromoCampaign"
import VoucherEmail from "../templates/marketing/VoucherEmail"
import AbandonedCart from "../templates/marketing/AbandonedCart"
import WishlistRestock from "../templates/marketing/WishlistRestock"
import Newsletter from "../templates/marketing/Newsletter"

type TemplateFactory = (data: Record<string, unknown>) => React.ReactElement

const templateRegistry: Record<EmailTemplateName, TemplateFactory | null> = {
  "verify-email": (data) => React.createElement(VerifyEmail, data as never),
  "forgot-password": (data) => React.createElement(ForgotPassword, data as never),
  "welcome": (data) => React.createElement(Welcome, data as never),
  "login-notification": null, // future
  "order-confirmation": (data) => React.createElement(OrderConfirmation, data as never),
  "payment-received": (data) => React.createElement(PaymentReceived, data as never),
  "order-shipped": (data) => React.createElement(OrderShipped, data as never),
  "order-delivered": (data) => React.createElement(OrderDelivered, data as never),
  "payment-reminder": (data) => React.createElement(PaymentReminder, data as never),
  "refund-notification": (data) => React.createElement(RefundNotification, data as never),
  "promo-campaign": (data) => React.createElement(PromoCampaign, data as never),
  "voucher-email": (data) => React.createElement(VoucherEmail, data as never),
  "abandoned-cart": (data) => React.createElement(AbandonedCart, data as never),
  "wishlist-restock": (data) => React.createElement(WishlistRestock, data as never),
  "newsletter": (data) => React.createElement(Newsletter, data as never),
}

export function getEmailTemplate(
  name: EmailTemplateName,
  data: Record<string, unknown>,
): React.ReactElement | null {
  const factory = templateRegistry[name]
  if (!factory) return null
  return factory(data)
}
