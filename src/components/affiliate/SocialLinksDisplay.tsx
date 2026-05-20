"use client"

import { ExternalLink } from "lucide-react"
import { socialLinksFromApplication, type AffiliateSocialValues } from "@/lib/affiliateSocial"

type Props = {
  app: AffiliateSocialValues & { social_media?: string }
  compact?: boolean
}

const platformColor: Record<string, string> = {
  instagram: "bg-pink-50 text-pink-700 border-pink-200",
  tiktok: "bg-slate-900 text-white border-slate-800",
  youtube: "bg-red-50 text-red-700 border-red-200",
  facebook: "bg-blue-50 text-blue-700 border-blue-200",
  whatsapp: "bg-emerald-50 text-emerald-700 border-emerald-200",
  telegram: "bg-sky-50 text-sky-700 border-sky-200",
  website: "bg-gray-50 text-gray-700 border-gray-200",
}

export default function SocialLinksDisplay({ app, compact }: Props) {
  const links = socialLinksFromApplication(app)
  if (!links.length) {
    return <p className="text-sm text-gray-400">—</p>
  }

  return (
    <div className={`flex flex-wrap gap-2 ${compact ? "" : "mt-2"}`}>
      {links.map((link) => (
        <a
          key={`${link.platform}-${link.raw}`}
          href={link.href}
          target="_blank"
          rel="noopener noreferrer"
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition hover:opacity-90 ${
            platformColor[link.platform] || platformColor.website
          }`}
        >
          {link.label}
          <ExternalLink className="h-3 w-3 shrink-0" />
        </a>
      ))}
    </div>
  )
}
