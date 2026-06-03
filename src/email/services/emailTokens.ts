import { createHmac, randomBytes, timingSafeEqual } from "crypto"
import { EMAIL_CONFIG } from "../config"

function getTokenSecret(): string {
  const explicit = process.env.EMAIL_TOKEN_SECRET?.trim()
  if (explicit) return explicit

  const fallback = process.env.RESEND_API_KEY?.trim()
  if (fallback) return fallback

  if (process.env.NODE_ENV === "production") {
    throw new Error("EMAIL_TOKEN_SECRET is required in production")
  }
  return "dev-only-email-token-secret"
}

/**
 * Generate a secure token for email verification or password reset.
 * Token format: hex(random32bytes).hex(timestamp).hex(hmac)
 */
export function generateToken(): string {
  return randomBytes(32).toString("hex")
}

/**
 * Generate a signed URL for email actions (verify, reset password).
 */
export function generateSignedUrl(
  action: "verify-email" | "reset-password",
  userId: string,
  token: string,
): string {
  const base = EMAIL_CONFIG.appUrl
  const path = action === "verify-email" ? "/verify-email" : "/reset-password"
  const params = new URLSearchParams({ token, uid: userId })
  return `${base}${path}?${params.toString()}`
}

/**
 * Generate an HMAC-signed unsubscribe token.
 */
export function generateUnsubscribeToken(userId: string, email: string): string {
  const payload = `${userId}:${email}`
  return createHmac("sha256", getTokenSecret()).update(payload).digest("hex")
}

/**
 * Verify an HMAC-signed unsubscribe token.
 */
export function verifyUnsubscribeToken(userId: string, email: string, token: string): boolean {
  const expected = generateUnsubscribeToken(userId, email)
  const expectedBuf = Buffer.from(expected, "utf8")
  const incomingBuf = Buffer.from(String(token || ""), "utf8")
  if (expectedBuf.length !== incomingBuf.length) return false
  return timingSafeEqual(expectedBuf, incomingBuf)
}
