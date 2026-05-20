"use client"

const LABEL_OPTIONS = [
  { value: "best_seller", label: "Best Seller" },
  { value: "new", label: "New" },
  { value: "promo", label: "Promo" },
  { value: "exclusive", label: "Exclusive" },
] as const

export type CategoryPillRow = { value: string; label: string }

type Props = {
  lang: string
  categoryPillRows: CategoryPillRow[]
  activeCategory: string
  onSelectCategory: (value: string) => void
  priceMin: string
  priceMax: string
  onPriceMin: (v: string) => void
  onPriceMax: (v: string) => void
  brandOptions: string[]
  selectedBrands: string[]
  onToggleBrand: (brand: string) => void
  ratingMin: number | null
  onRatingMin: (r: number | null) => void
  selectedLabels: string[]
  onToggleLabel: (label: string) => void
  onResetPage?: () => void
  className?: string
}

export default function ProductFiltersPanel({
  lang,
  categoryPillRows,
  activeCategory,
  onSelectCategory,
  priceMin,
  priceMax,
  onPriceMin,
  onPriceMax,
  brandOptions,
  selectedBrands,
  onToggleBrand,
  ratingMin,
  onRatingMin,
  selectedLabels,
  onToggleLabel,
  onResetPage,
  className = "",
}: Props) {
  const bump = () => onResetPage?.()

  return (
    <div className={`rounded-2xl border border-gray-100 bg-white p-5 shadow-sm ${className}`}>
      <div className="text-sm font-semibold">{lang === "EN" ? "Filters" : "Filter"}</div>

      <div className="mt-6 border-t pt-5">
        <div className="text-sm font-semibold">{lang === "EN" ? "Category" : "Kategori"}</div>
        <div className="mt-3 max-h-48 space-y-2 overflow-y-auto text-sm text-gray-700">
          {categoryPillRows
            .filter((c) => c.value !== "All")
            .map((c) => (
              <label key={c.value} className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={activeCategory === c.value}
                  onChange={() => {
                    if (activeCategory === c.value) onSelectCategory("All")
                    else onSelectCategory(c.value)
                    bump()
                  }}
                />
                {c.label}
              </label>
            ))}
        </div>
      </div>

      <div className="mt-6 border-t pt-5">
        <div className="text-sm font-semibold">{lang === "EN" ? "Price range" : "Rentang harga"}</div>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <input
            className="w-full rounded-xl border border-gray-200 p-2 text-sm"
            placeholder="Min"
            inputMode="numeric"
            value={priceMin}
            onChange={(e) => {
              onPriceMin(e.target.value)
              bump()
            }}
          />
          <input
            className="w-full rounded-xl border border-gray-200 p-2 text-sm"
            placeholder="Max"
            inputMode="numeric"
            value={priceMax}
            onChange={(e) => {
              onPriceMax(e.target.value)
              bump()
            }}
          />
        </div>
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          {"< 100K|100-500rb|500rb-1jt|> 1M".split("|").map((t) => (
            <button
              key={t}
              type="button"
              className="rounded-full border border-gray-200 px-3 py-1.5 text-gray-700 active:bg-gray-50"
              onClick={() => {
                if (t === "< 100K") {
                  onPriceMin("")
                  onPriceMax("100000")
                } else if (t === "100-500rb") {
                  onPriceMin("100000")
                  onPriceMax("500000")
                } else if (t === "500rb-1jt") {
                  onPriceMin("500000")
                  onPriceMax("1000000")
                } else {
                  onPriceMin("1000000")
                  onPriceMax("")
                }
                bump()
              }}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 border-t pt-5">
        <div className="text-sm font-semibold">Brand</div>
        <div className="mt-3 max-h-40 space-y-2 overflow-y-auto text-sm text-gray-700">
          {brandOptions.length === 0 && (
            <div className="text-xs text-gray-500">
              {lang === "EN" ? "No brands yet" : "Belum ada brand"}
            </div>
          )}
          {brandOptions.map((b) => (
            <label key={b} className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={selectedBrands.includes(b)}
                onChange={() => {
                  onToggleBrand(b)
                  bump()
                }}
              />
              {b}
            </label>
          ))}
        </div>
      </div>

      <div className="mt-6 border-t pt-5">
        <div className="text-sm font-semibold">Rating</div>
        <div className="mt-3 space-y-2 text-sm text-gray-700">
          {[4, 3, 2, 1].map((r) => (
            <label key={r} className="flex cursor-pointer items-center gap-2">
              <input
                type="radio"
                name="rating-filter"
                checked={ratingMin === r}
                onChange={() => {
                  onRatingMin(r)
                  bump()
                }}
              />
              {r} & up
            </label>
          ))}
          <button
            type="button"
            className="mt-2 text-xs text-gray-500 underline"
            onClick={() => {
              onRatingMin(null)
              bump()
            }}
          >
            {lang === "EN" ? "Reset rating" : "Reset rating"}
          </button>
        </div>
      </div>

      <div className="mt-6 border-t pt-5">
        <div className="text-sm font-semibold">{lang === "EN" ? "Product label" : "Label produk"}</div>
        <div className="mt-3 flex flex-wrap gap-2">
          {LABEL_OPTIONS.map((opt) => {
            const active = selectedLabels.includes(opt.value)
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onToggleLabel(opt.value)
                  bump()
                }}
                className={`rounded-full border px-3 py-1.5 text-xs transition ${
                  active
                    ? "border-gray-900 bg-gray-900 text-white"
                    : "border-gray-200 bg-white text-gray-700 hover:border-gray-400"
                }`}
              >
                {opt.label}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
