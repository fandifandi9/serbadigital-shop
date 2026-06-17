function formatFrom(name: string, address: string) {
  return `${name} <${address}>`
}

/** Di development, set RESEND_DEV_FROM=onboarding@resend.dev untuk tes lokal tanpa verifikasi domain. */
function resolveFromAddress(productionAddress: string | undefined, fallback: string): string {
  const name = process.env.EMAIL_FROM_NAME || "SERBADIGITAL"
  const devFrom = process.env.RESEND_DEV_FROM?.trim()
  if (process.env.NODE_ENV === "development" && devFrom) {
    return formatFrom(name, devFrom)
  }
  const addr = productionAddress?.trim() || fallback
  return formatFrom(name, addr)
}

export const EMAIL_CONFIG = {
  from: {
    noreply: resolveFromAddress(process.env.EMAIL_FROM_ADDRESS, "noreply@serbadigitalid.com"),
    support: resolveFromAddress(process.env.EMAIL_SUPPORT, "support@serbadigitalid.com"),
    invoice: resolveFromAddress(process.env.EMAIL_INVOICE, "invoice@serbadigitalid.com"),
    marketing: resolveFromAddress(process.env.EMAIL_MARKETING, "marketing@serbadigitalid.com"),
    otp: resolveFromAddress(process.env.EMAIL_OTP, "otp@serbadigitalid.com"),
  },

  appUrl: process.env.NEXT_PUBLIC_APP_URL || "https://serbadigitalid.com",
  appName: process.env.EMAIL_FROM_NAME || "SERBADIGITAL",

  token: {
    verifyEmailExpiryMs: 24 * 60 * 60 * 1000, // 24 hours
    resetPasswordExpiryMs: 60 * 60 * 1000,     // 1 hour
  },

  queue: {
    maxRetries: 3,
    retryDelaysMs: [60_000, 300_000, 1_800_000], // 1min, 5min, 30min
    batchSize: 10,
    cronSecret: process.env.EMAIL_QUEUE_CRON_SECRET || "",
  },

  rateLimit: {
    maxPerSecond: 8, // Resend allows 10/s, keep margin
  },
} as const

export type EmailSender = keyof typeof EMAIL_CONFIG.from
