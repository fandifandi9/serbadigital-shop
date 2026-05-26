/** URL webhook yang bisa dijangkau container Evolution (bukan localhost dari sisi container). */
export function whatsappWebhookPublicUrl(): string | null {
  const explicit = (process.env.WHATSAPP_WEBHOOK_URL || "").trim().replace(/\/$/, "")
  if (explicit) return appendWebhookSecret(explicit)

  const app = (process.env.NEXT_PUBLIC_APP_URL || "").trim().replace(/\/$/, "")
  if (app && !app.includes("localhost") && !app.includes("127.0.0.1")) {
    return appendWebhookSecret(`${app}/api/whatsapp/webhook`)
  }

  // Dev: Next.js di Windows + Docker di WSL → gunakan WHATSAPP_WEBHOOK_URL
  // (IP nameserver dari `cat /etc/resolv.conf` di WSL, mis. http://172.19.16.1:3000/...)
  const devHost = (process.env.WHATSAPP_WEBHOOK_HOST || "host.docker.internal").trim()
  return appendWebhookSecret(`http://${devHost}:3000/api/whatsapp/webhook`)
}

function appendWebhookSecret(baseUrl: string): string {
  const secret = (process.env.WHATSAPP_WEBHOOK_SECRET || "").trim()
  if (!secret || baseUrl.includes("secret=")) return baseUrl
  const join = baseUrl.includes("?") ? "&" : "?"
  return `${baseUrl}${join}secret=${encodeURIComponent(secret)}`
}
