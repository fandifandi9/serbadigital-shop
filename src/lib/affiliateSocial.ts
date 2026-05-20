export type SocialPlatform =
  | "instagram"
  | "tiktok"
  | "youtube"
  | "facebook"
  | "whatsapp"
  | "telegram"
  | "website"

export type SocialFieldKey =
  | "social_instagram"
  | "social_tiktok"
  | "social_youtube"
  | "social_facebook"
  | "social_whatsapp"
  | "social_telegram"
  | "social_website"

export const AFFILIATE_SOCIAL_FIELDS: {
  key: SocialFieldKey
  platform: SocialPlatform
  labelId: string
  labelEn: string
  placeholder: string
}[] = [
  { key: "social_instagram", platform: "instagram", labelId: "Instagram", labelEn: "Instagram", placeholder: "@username atau link" },
  { key: "social_tiktok", platform: "tiktok", labelId: "TikTok", labelEn: "TikTok", placeholder: "@username atau link" },
  { key: "social_youtube", platform: "youtube", labelId: "YouTube", labelEn: "YouTube", placeholder: "Channel / link" },
  { key: "social_facebook", platform: "facebook", labelId: "Facebook", labelEn: "Facebook", placeholder: "Halaman / link" },
  { key: "social_whatsapp", platform: "whatsapp", labelId: "WhatsApp", labelEn: "WhatsApp", placeholder: "628xxx" },
  { key: "social_telegram", platform: "telegram", labelId: "Telegram", labelEn: "Telegram", placeholder: "@username" },
  { key: "social_website", platform: "website", labelId: "Website / blog", labelEn: "Website / blog", placeholder: "https://..." },
]

export type AffiliateSocialValues = Partial<Record<SocialFieldKey, string>>

export function normalizeSocialInput(raw: string): string {
  return String(raw || "").trim()
}

export function buildSocialUrl(platform: SocialPlatform, raw: string): string {
  const v = normalizeSocialInput(raw)
  if (!v) return ""
  if (/^https?:\/\//i.test(v)) return v
  const handle = v.replace(/^@/, "")

  switch (platform) {
    case "instagram":
      return `https://instagram.com/${handle}`
    case "tiktok":
      return `https://www.tiktok.com/@${handle}`
    case "youtube":
      if (v.startsWith("@")) return `https://www.youtube.com/${handle}`
      return `https://www.youtube.com/${v}`
    case "facebook":
      return `https://www.facebook.com/${handle}`
    case "whatsapp": {
      const digits = v.replace(/\D/g, "")
      return digits ? `https://wa.me/${digits}` : ""
    }
    case "telegram":
      return `https://t.me/${handle}`
    case "website":
      return v.includes(".") ? `https://${v.replace(/^\/\//, "")}` : ""
    default:
      return v
  }
}

export function socialLinksFromApplication(app: AffiliateSocialValues & { social_media?: string }) {
  const links: { platform: SocialPlatform; label: string; href: string; raw: string }[] = []

  for (const field of AFFILIATE_SOCIAL_FIELDS) {
    const raw = normalizeSocialInput(app[field.key] || "")
    if (!raw) continue
    const href = buildSocialUrl(field.platform, raw)
    if (!href) continue
    links.push({ platform: field.platform, label: field.labelId, href, raw })
  }

  const legacy = normalizeSocialInput(app.social_media || "")
  if (legacy && links.length === 0) {
    links.push({
      platform: "website",
      label: "Sosial media",
      href: legacy.startsWith("http") ? legacy : `https://${legacy}`,
      raw: legacy,
    })
  }

  return links
}

export function hasAtLeastOneSocial(values: AffiliateSocialValues): boolean {
  return AFFILIATE_SOCIAL_FIELDS.some((f) => normalizeSocialInput(values[f.key] || ""))
}

export function socialPayloadFromForm(values: AffiliateSocialValues): Record<string, string> {
  const out: Record<string, string> = {}
  for (const field of AFFILIATE_SOCIAL_FIELDS) {
    const v = normalizeSocialInput(values[field.key] || "")
    if (v) out[field.key] = v
  }
  return out
}
