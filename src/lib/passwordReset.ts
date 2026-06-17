import { timingSafeEqual } from "crypto"
import { EMAIL_CONFIG } from "@/email/config"

/** ISO string — simpan di field `text` di koleksi `users` (bukan `date` PB). */
export function createPasswordResetExpiryIso(): string {
  return new Date(Date.now() + EMAIL_CONFIG.token.resetPasswordExpiryMs).toISOString()
}

/**
 * Parse expiry dari PocketBase.
 * Field `date` di PB hanya menyimpan YYYY-MM-DD → tanpa fix akan dianggap expired di hari yang sama.
 */
export function parsePasswordResetExpiryMs(raw: unknown): number | null {
  if (raw == null || raw === "") return null
  const s = String(raw).trim()

  if (/^\d+$/.test(s)) {
    const n = Number(s)
    return Number.isFinite(n) ? n : null
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return new Date(`${s}T23:59:59.999Z`).getTime()
  }

  const t = new Date(s).getTime()
  return Number.isNaN(t) ? null : t
}

export function passwordResetTokensMatch(stored: unknown, incoming: string): boolean {
  const a = String(stored || "").trim()
  const b = String(incoming || "").trim()
  if (!a || !b || a.length !== b.length) return false
  try {
    return timingSafeEqual(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"))
  } catch {
    return false
  }
}

export type PasswordResetValidationResult =
  | { ok: true; userId: string }
  | { ok: false; code: "missing_params" | "not_found" | "invalid_token" | "expired" | "no_token" }

export function validatePasswordResetRecord(
  user: Record<string, unknown> | null | undefined,
  token: string,
  uid: string,
): PasswordResetValidationResult {
  if (!token.trim() || !uid.trim()) {
    return { ok: false, code: "missing_params" }
  }

  if (!user) {
    return { ok: false, code: "not_found" }
  }

  const storedToken = user.password_reset_token
  if (!storedToken) {
    return { ok: false, code: "no_token" }
  }

  if (!passwordResetTokensMatch(storedToken, token)) {
    return { ok: false, code: "invalid_token" }
  }

  const expiresMs = parsePasswordResetExpiryMs(user.password_reset_expires)
  if (expiresMs == null || Date.now() > expiresMs) {
    return { ok: false, code: "expired" }
  }

  return { ok: true, userId: uid }
}

export function logPasswordResetDebug(
  scope: string,
  data: Record<string, unknown>,
) {
  if (process.env.NODE_ENV === "production" && process.env.RESET_PASSWORD_DEBUG !== "1") {
    return
  }
  console.info(`[${scope}]`, data)
}
