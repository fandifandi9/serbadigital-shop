import { NextResponse } from "next/server"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"
import { sendAuthEmail } from "@/email/services/emailService"
import { generateToken, generateSignedUrl } from "@/email/services/emailTokens"
import { EMAIL_CONFIG } from "@/email/config"
import { normalizeEmailForAuth } from "@/lib/emailAuth"

export async function POST(req: Request) {
  try {
    const { email } = await req.json()
    if (!email) {
      return NextResponse.json({ error: "Email required" }, { status: 400 })
    }

    const normalizedEmail = normalizeEmailForAuth(email)
    const pb = createServerPocketBase()
    const ok = await ensurePocketBaseAdmin(pb)
    if (!ok) {
      return NextResponse.json({ error: "Server auth failed" }, { status: 500 })
    }

    // Always return success to prevent email enumeration
    const successResponse = NextResponse.json({ sent: true })

    let user
    try {
      const results = await pb.collection("users").getList(1, 1, {
        filter: `email = "${normalizedEmail}"`,
      })
      if (results.items.length === 0) return successResponse
      user = results.items[0]
    } catch {
      return successResponse
    }

    const token = generateToken()
    const expiresAt = new Date(Date.now() + EMAIL_CONFIG.token.resetPasswordExpiryMs).toISOString()

    await pb.collection("users").update(user.id, {
      password_reset_token: token,
      password_reset_expires: expiresAt,
    })

    const resetUrl = generateSignedUrl("reset-password", user.id, token)

    await sendAuthEmail(
      user.email,
      "forgot-password",
      {
        name: user.name || "Pelanggan",
        resetUrl,
        expiresIn: "1 jam",
      },
      "Reset Password - SERBADIGITAL",
    )

    return successResponse
  } catch (err) {
    console.error("[ForgotPassword]", err)
    return NextResponse.json({ sent: true })
  }
}
