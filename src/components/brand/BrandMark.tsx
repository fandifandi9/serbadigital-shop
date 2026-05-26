"use client"

import Link from "next/link"
import { useStoreIdentity } from "@/context/StoreIdentityContext"
import { storeLogoSrc } from "@/lib/storeIdentity"
import { BRAND_NAME, BRAND_SHORT } from "@/lib/siteBrand"

type Props = {
  showText?: boolean
  variant?: "full" | "short"
  size?: "sm" | "md" | "lg"
  href?: string
  className?: string
  inverted?: boolean
}

const sizeMap = {
  sm: { box: 28, text: "text-sm" },
  md: { box: 32, text: "text-base sm:text-lg" },
  lg: { box: 40, text: "text-lg sm:text-xl" },
} as const

export default function BrandMark({
  showText = true,
  variant = "full",
  size = "md",
  href = "/",
  className = "",
  inverted = false,
}: Props) {
  const { identity } = useStoreIdentity()
  const s = sizeMap[size]
  const label =
    variant === "full"
      ? identity.storeName || BRAND_NAME
      : identity.storeShortName || BRAND_SHORT
  const textClass = inverted ? "text-white" : "text-gray-900"
  const hasRealLogo = !!identity.logoUrl

  const inner = (
    <>
      {hasRealLogo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={identity.logoUrl!}
          alt=""
          width={s.box}
          height={s.box}
          className="shrink-0 rounded-lg object-contain"
          aria-hidden
        />
      ) : null}
      {showText ? (
        <span className={`truncate font-bold tracking-wide ${s.text} ${textClass}`}>{label}</span>
      ) : null}
    </>
  )

  const wrapClass = `inline-flex min-w-0 items-center gap-2 ${className}`.trim()

  if (href) {
    return (
      <Link href={href} className={wrapClass} aria-label={label}>
        {inner}
      </Link>
    )
  }

  return <div className={wrapClass}>{inner}</div>
}
