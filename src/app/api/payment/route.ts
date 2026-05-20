import { NextResponse } from "next/server"

// ==============================
// ✅ GET (UNTUK TEST DI BROWSER)
// ==============================
export async function GET() {
  return NextResponse.json({
    success: true,
    message: "API Payment aktif 🚀",
  })
}

// ==============================
// 💳 POST (UNTUK CHECKOUT)
// ==============================
export async function POST(req: Request) {
  try {
    const body = await req.json()

    const {
      name,
      email,
      phone,
      amount,
    } = body

    // 🔥 VALIDASI
    if (!name || !email || !amount) {
      return NextResponse.json(
        { error: "Data tidak lengkap" },
        { status: 400 }
      )
    }

    // ==============================
    // 🔥 SIMULASI PAYMENT (sementara)
    // ==============================
    const fakePaymentUrl = "https://payment-gateway.com/invoice/123456"

    return NextResponse.json({
      success: true,
      payment_url: fakePaymentUrl,
      message: "Payment berhasil dibuat",
    })

  } catch (error) {
    console.error("PAYMENT ERROR:", error)

    return NextResponse.json(
      { error: "Server error" },
      { status: 500 }
    )
  }
}