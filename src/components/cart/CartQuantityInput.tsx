"use client"

import { useEffect, useState } from "react"
import { Minus, Plus } from "lucide-react"

type Props = {
  value: number
  max?: number | null
  min?: number
  disabled?: boolean
  onChange: (qty: number) => void
  className?: string
  lang?: "EN" | "ID"
}

export default function CartQuantityInput({
  value,
  max = null,
  min = 1,
  disabled = false,
  onChange,
  className = "",
  lang = "ID",
}: Props) {
  const [draft, setDraft] = useState(String(value))

  useEffect(() => {
    setDraft(String(value))
  }, [value])

  const capMax = max !== null && max !== undefined ? Math.max(0, Math.floor(max)) : null
  const floorMin = Math.max(1, Math.floor(min) || 1)

  const commit = (raw: string) => {
    const parsed = Math.floor(Number(raw.replace(/\D/g, "")) || 0)
    if (!parsed || parsed < floorMin) {
      onChange(floorMin)
      setDraft(String(floorMin))
      return
    }
    let next = parsed
    if (capMax !== null) {
      if (capMax <= 0) {
        onChange(floorMin)
        setDraft(String(floorMin))
        return
      }
      if (next > capMax) {
        next = capMax
        if (typeof window !== "undefined") {
          window.dispatchEvent(
            new CustomEvent("toast", {
              detail: {
                message:
                  lang === "EN"
                    ? `Maximum ${capMax} unit(s) available.`
                    : `Maksimal ${capMax} unit tersedia.`,
                type: "error",
              },
            }),
          )
        }
      }
    }
    onChange(next)
    setDraft(String(next))
  }

  const atMax = capMax !== null && capMax > 0 && value >= capMax

  return (
    <div
      className={`inline-flex items-center overflow-hidden rounded-xl border border-gray-200 bg-white ${className}`}
    >
      <button
        type="button"
        onClick={() => onChange(Math.max(floorMin, value - 1))}
        disabled={disabled || value <= floorMin}
        className="px-3 py-2 text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
        aria-label={lang === "EN" ? "Decrease" : "Kurangi"}
      >
        <Minus className="h-4 w-4" />
      </button>
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        aria-label={lang === "EN" ? "Quantity" : "Jumlah"}
        disabled={disabled || capMax === 0}
        value={draft}
        onChange={(e) => setDraft(e.target.value.replace(/\D/g, ""))}
        onBlur={() => commit(draft)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault()
            commit(draft)
            ;(e.target as HTMLInputElement).blur()
          }
        }}
        className="min-w-[3rem] max-w-[5rem] border-x border-gray-200 px-2 py-2 text-center text-sm font-semibold tabular-nums outline-none focus:bg-gray-50 disabled:opacity-50"
      />
      <button
        type="button"
        onClick={() => {
          const next = value + 1
          if (capMax !== null && next > capMax) {
            commit(String(capMax))
            return
          }
          onChange(next)
        }}
        disabled={disabled || atMax || capMax === 0}
        className="px-3 py-2 text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
        aria-label={lang === "EN" ? "Increase" : "Tambah"}
      >
        <Plus className="h-4 w-4" />
      </button>
    </div>
  )
}
