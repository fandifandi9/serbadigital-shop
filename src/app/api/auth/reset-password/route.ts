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
    const { token, uid, password, passwordConfirm } = await req.json()
    const tokenStr = String(token || "").trim()
    const uidStr = String(uid || "").trim()

    logPasswordResetDebug("ResetPassword", {
      step: "request",
      uid: uidStr,
      tokenLength: tokenStr.length,
    })

    if (!tokenStr || !uidStr || !password || !passwordConfirm) {
      return NextResponse.json({ error: "All fields required", code: "missing_params" }, { status: 400 })
    }

    if (password !== passwordConfirm) {
      return NextResponse.json({ error: "Passwords do not match", code: "mismatch" }, { status: 400 })
    }

    if (password.length < 8) {
      return NextResponse.json({ error: "Password must be at least 8 characters", code: "weak" }, { status: 400 })
    }

    const pb = createServerPocketBase()
    const ok = await ensurePocketBaseAdmin(pb)
    if (!ok) {
      return NextResponse.json({ error: "Server auth failed", code: "server" }, { status: 500 })
    }

    let user: Record<string, unknown> | null = null
    try {
      user = await pb.collection("users").getOne(uidStr, { fields: USER_RESET_FIELDS })
    } catch (err) {
      logPasswordResetDebug("ResetPassword", {
        step: "getOne_failed",
        uid: uidStr,
        error: err instanceof Error ? err.message : String(err),
      })
      return NextResponse.json({ error: "Invalid or expired link", code: "not_found" }, { status: 400 })
    }

    const validation = validatePasswordResetRecord(user, tokenStr, uidStr)
    if (!validation.ok) {
      logPasswordResetDebug("ResetPassword", {
        step: "rejected",
        code: validation.code,
        storedExpires: user?.password_reset_expires,
        now: new Date().toISOString(),
      })
      const messages: Record<string, string> = {
        invalid_token: "Invalid or expired link",
        expired: "Link expired, please request a new one",
        no_token: "Invalid or expired link",
        not_found: "Invalid or expired link",
        missing_params: "Invalid or expired link",
      }
      return NextResponse.json(
        { error: messages[validation.code] || "Invalid or expired link", code: validation.code },
        { status: 400 },
      )
    }

    await pb.collection("users").update(uidStr, {
      password,
      passwordConfirm,
      password_reset_token: "",
      password_reset_expires: "",
    })

    logPasswordResetDebug("ResetPassword", { step: "success", uid: uidStr })
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error("[ResetPassword]", err)
    return NextResponse.json({ error: "Internal error", code: "server" }, { status: 500 })
  }
}
