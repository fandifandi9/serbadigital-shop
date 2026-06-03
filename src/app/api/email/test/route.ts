import { NextResponse } from "next/server"
import { sendEmail } from "@/email/services/emailService"
import type { EmailTemplateName } from "@/email/types"
import { EMAIL_CONFIG } from "@/email/config"

const SAMPLE_DATA: Record<string, Record<string, unknown>> = {
  "verify-email": {
    name: "Test User",
    verifyUrl: `${EMAIL_CONFIG.appUrl}/verify-email?token=test&uid=test`,
    expiresIn: "24 jam",
  },
  "forgot-password": {
    name: "Test User",
    resetUrl: `${EMAIL_CONFIG.appUrl}/reset-password?token=test&uid=test`,
    expiresIn: "1 jam",
  },
  "welcome": {
    name: "Test User",
    loginUrl: EMAIL_CONFIG.appUrl,
  },
  "order-confirmation": {
    name: "Test User",
    orderId: "TEST-001",
    orderDate: new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }),
    items: [
      { name: "Tripod Profesional", quantity: 1, price: 899000 },
      { name: "Quick Release Plate", quantity: 2, price: 150000 },
    ],
    subtotal: 1199000,
    shippingCost: 25000,
    discount: 50000,
    total: 1174000,
    paymentMethod: "Transfer Bank BCA",
    shippingAddress: "Jl. Contoh No. 123, Jakarta Selatan, DKI Jakarta 12345",
    trackOrderUrl: `${EMAIL_CONFIG.appUrl}/profile/orders`,
  },
  "payment-received": {
    name: "Test User",
    orderId: "TEST-001",
    total: 1174000,
    paymentMethod: "Transfer Bank BCA",
    trackOrderUrl: `${EMAIL_CONFIG.appUrl}/profile/orders`,
  },
  "order-shipped": {
    name: "Test User",
    orderId: "TEST-001",
    courierName: "JNE Express",
    trackingNumber: "JNETEST123456789",
    trackingUrl: "https://www.jne.co.id/id/tracking/trace",
    estimatedDelivery: "2-3 hari kerja",
    trackOrderUrl: `${EMAIL_CONFIG.appUrl}/profile/orders`,
  },
  "order-delivered": {
    name: "Test User",
    orderId: "TEST-001",
    reviewUrl: `${EMAIL_CONFIG.appUrl}/profile/orders`,
  },
  "payment-reminder": {
    name: "Test User",
    orderId: "TEST-001",
    total: 1174000,
    bankName: "BCA",
    accountNumber: "1234567890",
    accountHolder: "PT SERBADIGITAL",
    uniqueCode: "123",
    expiresAt: "26 Mei 2026, 23:59",
    payUrl: `${EMAIL_CONFIG.appUrl}/profile/orders`,
  },
  "refund-notification": {
    name: "Test User",
    orderId: "TEST-001",
    refundAmount: 500000,
    reason: "Produk tidak sesuai deskripsi",
    contactUrl: `${EMAIL_CONFIG.appUrl}/contact`,
  },
  "promo-campaign": {
    name: "Test User",
    title: "Flash Sale Akhir Bulan!",
    description: "Diskon hingga 50% untuk semua produk tripod dan aksesoris kamera. Promo berlaku sampai 31 Mei 2026.",
    ctaText: "Lihat Promo",
    ctaUrl: `${EMAIL_CONFIG.appUrl}/products`,
  },
  "voucher-email": {
    name: "Test User",
    voucherCode: "HEMAT50K",
    discountLabel: "Diskon Rp 50.000",
    minPurchase: "Rp 300.000",
    expiresAt: "31 Mei 2026",
    shopUrl: `${EMAIL_CONFIG.appUrl}/products`,
  },
  "abandoned-cart": {
    name: "Test User",
    itemCount: 3,
    cartUrl: `${EMAIL_CONFIG.appUrl}/cart`,
  },
  "wishlist-restock": {
    name: "Test User",
    productName: "COSTA Tripod AT2F Profesional",
    productUrl: `${EMAIL_CONFIG.appUrl}/products`,
    price: 899000,
  },
  "newsletter": {
    name: "Test User",
    title: "Newsletter SERBADIGITAL - Mei 2026",
    greeting: "Berikut update terbaru dari SERBADIGITAL bulan ini.",
    sections: [
      {
        heading: "Produk Baru",
        body: "Kami telah menambahkan 10 produk tripod baru dari brand COSTA dan VIDO.",
        ctaText: "Lihat Produk Baru",
        ctaUrl: `${EMAIL_CONFIG.appUrl}/products`,
      },
      {
        heading: "Tips Fotografi",
        body: "Panduan memilih tripod yang tepat untuk kebutuhan fotografi dan videografi Anda.",
      },
    ],
  },
}

export async function POST(req: Request) {
  try {
    const { to, template } = await req.json()

    if (!to || !template) {
      return NextResponse.json({ error: "to and template required" }, { status: 400 })
    }

    const templateData = SAMPLE_DATA[template] || { name: "Test User" }

    const result = await sendEmail({
      to,
      subject: `[TEST] ${template} - SERBADIGITAL`,
      template: template as EmailTemplateName,
      templateData,
      from: "noreply",
      priority: "high",
    })

    return NextResponse.json(result)
  } catch (err) {
    console.error("[TestEmail]", err)
    return NextResponse.json({ error: "Internal error" }, { status: 500 })
  }
}
