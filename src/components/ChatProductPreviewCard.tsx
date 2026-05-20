"use client"

type ChatProductPreviewCardProps = {
  title: string
  pathname: string
  imageUrl?: string
  price?: number
  className?: string
  subtitle?: string
}

const formatRp = (n: number) => `Rp${n.toLocaleString("id-ID")}`

const GREY_FALLBACK_IMG =
  "data:image/svg+xml," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="112" height="112"><rect fill="#f3f4f6" width="112" height="112"/><rect fill="#e5e7eb" x="24" y="40" width="64" height="48" rx="4"/></svg>`
  )

export function ChatProductPreviewCard({
  title,
  pathname,
  imageUrl,
  price,
  className = "",
  subtitle,
}: ChatProductPreviewCardProps) {
  const openProduct = () => {
    const path = pathname.startsWith("/") ? pathname : `/${pathname}`
    window.open(`${window.location.origin}${path}`, "_blank", "noopener,noreferrer")
  }

  const raw = (imageUrl || "").trim()
  let imgSrc = GREY_FALLBACK_IMG
  if (raw.startsWith("http://") || raw.startsWith("https://") || raw.startsWith("data:")) {
    imgSrc = raw
  } else if (raw.startsWith("/")) {
    imgSrc = typeof window !== "undefined" ? `${window.location.origin}${raw}` : raw
  } else if (raw) {
    imgSrc = raw
  }

  return (
    <button
      type="button"
      onClick={openProduct}
      className={`flex w-full max-w-full items-stretch gap-3 rounded-xl border border-gray-200 bg-white p-2.5 text-left shadow-sm transition hover:border-slate-300 hover:bg-slate-50 ${className}`}
    >
      <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-gray-100">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imgSrc}
          alt=""
          className="h-full w-full object-cover"
          onError={(e) => {
            const img = e.currentTarget
            if (!img.dataset.fallbackApplied) {
              img.dataset.fallbackApplied = "1"
              img.src = GREY_FALLBACK_IMG
            }
          }}
        />
      </div>
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-sm font-semibold leading-snug text-gray-900">{title}</p>
        {typeof price === "number" && !Number.isNaN(price) ? (
          <p className="mt-1 text-sm font-bold text-red-600">{formatRp(price)}</p>
        ) : null}
        <p className="mt-1 text-[11px] text-blue-600">
          {subtitle ?? "Klik untuk buka produk · tab baru"}
        </p>
      </div>
    </button>
  )
}
