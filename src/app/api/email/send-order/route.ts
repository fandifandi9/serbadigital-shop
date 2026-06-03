import { NextResponse } from "next/server"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"
import {
  sendOrderConfirmationEmail,
  sendPaymentReceivedEmail,
  sendOrderShippedEmail,
  sendOrderDeliveredEmail,
  sendPaymentReminderEmail,
  sendRefundEmail,
} from "@/email/services/orderEmails"

type OrderEmailAction =
  | "order-confirmation"
  | "payment-received"
  | "order-shipped"
  | "order-delivered"
  | "payment-reminder"
  | "refund"

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const { orderId, action, extra } = body as {
      orderId: string
      action: OrderEmailAction
      extra?: Record<string, unknown>
    }

    if (!orderId || !action) {
      return NextResponse.json({ error: "orderId and action required" }, { status: 400 })
    }

    const pb = createServerPocketBase()
    const ok = await ensurePocketBaseAdmin(pb)
    if (!ok) {
      return NextResponse.json({ error: "Server auth failed" }, { status: 500 })
    }

    // Fetch order
    let order
    try {
      order = await pb.collection("orders").getOne(orderId)
    } catch {
      return NextResponse.json({ error: "Order not found" }, { status: 404 })
    }

    // Fetch user
    const userId = order.user_id || order.user || ""
    let user
    try {
      user = await pb.collection("users").getOne(userId)
    } catch {
      return NextResponse.json({ error: "User not found for this order" }, { status: 404 })
    }

    const ctx = {
      userId: user.id,
      userEmail: user.email,
      userName: user.name || "Pelanggan",
      orderId: order.order_number || order.id,
    }

    let result: unknown

    switch (action) {
      case "order-confirmation": {
        const items = (order.items || []).map((item: Record<string, unknown>) => ({
          name: String(item.name || item.product_name || ""),
          quantity: Number(item.quantity || 1),
          price: Number(item.price || 0),
          variant: String(item.variant_label || item.variant || ""),
        }))

        result = await sendOrderConfirmationEmail(ctx, {
          orderDate: new Date(order.created).toLocaleDateString("id-ID", {
            day: "numeric", month: "long", year: "numeric",
          }),
          items,
          subtotal: Number(order.subtotal || 0),
          shippingCost: Number(order.shipping_cost || 0),
          discount: Number(order.discount_amount || order.voucher_discount || 0),
          total: Number(order.total || order.grand_total || 0),
          paymentMethod: String(order.payment_method || order.payment_mode || "Transfer"),
          shippingAddress: String(order.shipping_address || order.address || ""),
        })
        break
      }

      case "payment-received":
        result = await sendPaymentReceivedEmail(
          ctx,
          Number(order.total || order.grand_total || 0),
          String(order.payment_method || order.payment_mode || "Transfer"),
        )
        break

      case "order-shipped":
        result = await sendOrderShippedEmail(ctx, {
          courierName: String(extra?.courierName || order.courier_name || order.shipping_courier || ""),
          trackingNumber: String(extra?.trackingNumber || order.tracking_number || order.resi || ""),
          trackingUrl: String(extra?.trackingUrl || ""),
          estimatedDelivery: String(extra?.estimatedDelivery || ""),
        })
        break

      case "order-delivered":
        result = await sendOrderDeliveredEmail(ctx)
        break

      case "payment-reminder":
        result = await sendPaymentReminderEmail(ctx, {
          total: Number(order.total || order.grand_total || 0),
          bankName: String(order.bank_name || extra?.bankName || ""),
          accountNumber: String(order.bank_account || extra?.accountNumber || ""),
          accountHolder: String(order.bank_holder || extra?.accountHolder || ""),
          uniqueCode: String(order.unique_code || extra?.uniqueCode || ""),
          expiresAt: String(extra?.expiresAt || ""),
        })
        break

      case "refund":
        result = await sendRefundEmail(
          ctx,
          Number(extra?.refundAmount || order.total || 0),
          String(extra?.reason || ""),
        )
        break

      default:
        return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 })
    }

    return NextResponse.json({ success: true, result })
  } catch (err) {
    console.error("[SendOrderEmail]", err)
    return NextResponse.json({ error: "Internal error" }, { status: 500 })
  }
}
