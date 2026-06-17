import { NextResponse } from "next/server"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"
import { sendAuthEmail, isResendConfigured } from "@/email/services/emailService"
import { generateToken, generateSignedUrl } from "@/email/services/emailTokens"
import { escapePbFilterValue, normalizeEmailForAuth } from "@/lib/emailAuth"
import {
  createPasswordResetExpiryIso,
  logPasswordResetDebug,
} from "@/lib/passwordReset"

/** Respons generik — cegah enumerasi email terdaftar/tidak. */
const genericSuccess = () => NextResponse.json({ sent: true })

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as { email?: string }
    const normalizedEmail = normalizeEmailForAuth(String(body.email || ""))
    if (!normalizedEmail) {
      return NextResponse.json({ error: "Email wajib diisi" }, { status: 400 })
    }

    if (!isResendConfigured()) {
      console.error("[ForgotPassword] RESEND_API_KEY tidak ada di environment server")
      return NextResponse.json(
        { error: "Layanan email belum dikonfigurasi. Hubungi admin toko." },
        { status: 503 },
      )
    }

    const pb = createServerPocketBase()
    const adminOk = await ensurePocketBaseAdmin(pb)
    if (!adminOk) {
      console.error("[ForgotPassword] PocketBase admin auth gagal — cek POCKETBASE_ADMIN_EMAIL/PASSWORD")
      return NextResponse.json(
        { error: "Server tidak dapat memproses reset password. Hubungi admin." },
        { status: 503 },
      )
    }

    let user: { id: string; email: string; name?: string }
    try {
      const results = await pb.collection("users").getList(1, 1, {
        filter: `email = "${escapePbFilterValue(normalizedEmail)}"`,
      })
      if (results.items.length === 0) return genericSuccess()
      user = results.items[0] as unknown as { id: string; email: string; name?: string }
    } catch (lookupErr) {
      console.error("[ForgotPassword] Gagal mencari user:", lookupErr)
      return genericSuccess()
    }

    const token = generateToken()
    const expiresAt = createPasswordResetExpiryIso()

    logPasswordResetDebug("ForgotPassword", {
      step: "create_token",
      userId: user.id,
      email: user.email,
      tokenLength: token.length,
      tokenPrefix: token.slice(0, 8),
      expiresAt,
      collection: "users",
      fields: ["password_reset_token", "password_reset_expires"],
    })

    try {
      await pb.collection("users").update(user.id, {
        password_reset_token: token,
        password_reset_expires: expiresAt,
      })
      logPasswordResetDebug("ForgotPassword", {
        step: "saved_to_pocketbase",
        userId: user.id,
        expiresAt,
      })
    } catch (updateErr) {
      console.error(
        "[ForgotPassword] Gagal simpan token — jalankan POST /api/setup/email-collections dari admin:",
        updateErr,
      )
      return NextResponse.json(
        {
          error:
            "Field reset password belum ada di PocketBase. Admin: buka setup email collections.",
        },
        { status: 503 },
      )
    }

    const resetUrl = generateSignedUrl("reset-password", user.id, token)

    logPasswordResetDebug("ForgotPassword", {
      step: "email_url",
      resetUrlHost: (() => {
        try {
          return new URL(resetUrl).host
        } catch {
          return "invalid"
        }
      })(),
      uid: user.id,
    })

    const result = await sendAuthEmail(
      user.email,
      "forgot-password",
      {
        name: user.name || "Pelanggan",
        resetUrl,
        expiresIn: "1 jam",
      },
      "Reset Password - SERBADIGITAL",
    )

    if (!result.success) {
      console.error("[ForgotPassword] Resend gagal:", result.error, "→", user.email)
      const errText = String(result.error || "")
      const domainHint = /domain is not verified/i.test(errText)
      return NextResponse.json(
        {
          error: domainHint
            ? process.env.NODE_ENV === "development"
              ? "Domain belum verified di Resend. Untuk tes lokal, set RESEND_DEV_FROM=onboarding@resend.dev di .env.local lalu restart npm run dev."
              : "Domain email belum diverifikasi di Resend. Admin: verifikasi serbadigitalid.com di resend.com/domains."
            : "Gagal mengirim email reset. Coba lagi nanti.",
        },
        { status: 502 },
      )
    }

    return genericSuccess()
  } catch (err) {
    console.error("[ForgotPassword] Unexpected:", err)
    return NextResponse.json(
      { error: "Terjadi kesalahan server. Coba lagi nanti." },
      { status: 500 },
    )
  }
}
