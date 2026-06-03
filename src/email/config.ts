export const EMAIL_CONFIG = {
  from: {
    noreply: `${process.env.EMAIL_FROM_NAME || "SERBADIGITAL"} <${process.env.EMAIL_FROM_ADDRESS || "noreply@serbadigitalid.com"}>`,
    support: `${process.env.EMAIL_FROM_NAME || "SERBADIGITAL"} <${process.env.EMAIL_SUPPORT || "support@serbadigitalid.com"}>`,
    invoice: `${process.env.EMAIL_FROM_NAME || "SERBADIGITAL"} <${process.env.EMAIL_INVOICE || "invoice@serbadigitalid.com"}>`,
    marketing: `${process.env.EMAIL_FROM_NAME || "SERBADIGITAL"} <${process.env.EMAIL_MARKETING || "marketing@serbadigitalid.com"}>`,
    otp: `${process.env.EMAIL_FROM_NAME || "SERBADIGITAL"} <${process.env.EMAIL_OTP || "otp@serbadigitalid.com"}>`,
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
