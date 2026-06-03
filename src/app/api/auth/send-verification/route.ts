import { NextResponse } from "next/server"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"
import { sendAuthEmail } from "@/email/services/emailService"
import { generateToken, generateSignedUrl } from "@/email/services/emailTokens"
import { EMAIL_CONFIG } from "@/email/config"

export async function POST(req: Request) {
  try {
    const { userId } = await req.json()
    if (!userId) {
      return NextResponse.json({ error: "userId required" }, { status: 400 })
    }

    const pb = createServerPocketBase()
    const ok = await ensurePocketBaseAdmin(pb)
    if (!ok) {
      return NextResponse.json({ error: "Server auth failed" }, { status: 500 })
    }

    const user = await pb.collection("users").getOne(userId)
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    if (user.verified) {
      return NextResponse.json({ already: true })
    }

    const token = generateToken()
    const expiresAt = new Date(Date.now() + EMAIL_CONFIG.token.verifyEmailExpiryMs).toISOString()

    await pb.collection("users").update(userId, {
      email_verify_token: token,
      email_verify_expires: expiresAt,
    })

    const verifyUrl = generateSignedUrl("verify-email", userId, token)

    const result = await sendAuthEmail(
      user.email,
      "verify-email",
      {
        name: user.name || "Pelanggan",
        verifyUrl,
        expiresIn: "24 jam",
      },
      "Verifikasi Email - SERBADIGITAL",
    )

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 500 })
    }

    return NextResponse.json({ sent: true })
  } catch (err) {
    console.error("[SendVerification]", err)
    return NextResponse.json({ error: "Internal error" }, { status: 500 })
  }
}
