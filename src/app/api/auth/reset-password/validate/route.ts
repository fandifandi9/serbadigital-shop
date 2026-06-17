import { NextResponse } from "next/server"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"
import {
  logPasswordResetDebug,
  validatePasswordResetRecord,
} from "@/lib/passwordReset"

const USER_RESET_FIELDS =
  "id,email,password_reset_token,password_reset_expires"

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as { token?: string; uid?: string }
    const token = String(body.token || "").trim()
    const uid = String(body.uid || "").trim()

    logPasswordResetDebug("ResetPasswordValidate", {
      step: "request",
      uid,
      tokenLength: token.length,
      tokenPrefix: token.slice(0, 8),
    })

    const pb = createServerPocketBase()
    if (!(await ensurePocketBaseAdmin(pb))) {
      return NextResponse.json({ valid: false, code: "server", error: "Server auth failed" }, { status: 503 })
    }

    let user: Record<string, unknown> | null = null
    try {
      user = await pb.collection("users").getOne(uid, { fields: USER_RESET_FIELDS })
    } catch (err) {
      logPasswordResetDebug("ResetPasswordValidate", {
        step: "getOne_failed",
        uid,
        error: err instanceof Error ? err.message : String(err),
      })
      return NextResponse.json({
        valid: false,
        code: "not_found",
        error: "Invalid or expired link",
      })
    }

    if (!user) {
      return NextResponse.json({
        valid: false,
        code: "not_found",
        error: "Invalid or expired link",
      })
    }

    logPasswordResetDebug("ResetPasswordValidate", {
      step: "loaded_user",
      uid,
      hasStoredToken: Boolean(user.password_reset_token),
      storedTokenLength: String(user.password_reset_token || "").length,
      storedExpires: user.password_reset_expires,
      now: new Date().toISOString(),
    })

    const result = validatePasswordResetRecord(user, token, uid)

    if (!result.ok) {
      logPasswordResetDebug("ResetPasswordValidate", {
        step: "rejected",
        code: result.code,
        uid,
      })
      const messages: Record<string, string> = {
        missing_params: "Link reset tidak lengkap.",
        not_found: "Invalid or expired link",
        no_token: "Tidak ada permintaan reset aktif. Minta link baru.",
        invalid_token: "Token tidak cocok. Minta link reset baru.",
        expired: "Link expired, please request a new one",
      }
      return NextResponse.json({
        valid: false,
        code: result.code,
        error: messages[result.code] || "Invalid or expired link",
      })
    }

    logPasswordResetDebug("ResetPasswordValidate", { step: "ok", uid })
    return NextResponse.json({ valid: true })
  } catch (err) {
    console.error("[ResetPasswordValidate]", err)
    return NextResponse.json({ valid: false, code: "server", error: "Internal error" }, { status: 500 })
  }
}
