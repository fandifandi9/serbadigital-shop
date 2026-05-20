"use client"

import Link from "next/link"
import type { MouseEventHandler, ReactNode } from "react"
import type { OrderAction } from "@/lib/orderActions"

type Props = {
  action: OrderAction
  className?: string
  leftIcon?: ReactNode
}

const baseClass =
  "inline-flex items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-semibold transition"

const variantClass = (variant: OrderAction["variant"]) => {
  switch (variant) {
    case "danger":
      return "bg-rose-600 text-white hover:bg-rose-700"
    case "secondary":
      return "border border-gray-200 bg-white text-gray-800 hover:bg-gray-50"
    case "primary":
    default:
      return "bg-gray-900 text-white hover:bg-black"
  }
}

export default function OrderActionButton({ action, className, leftIcon }: Props) {
  const disabled = Boolean(action.disabled)
  const classes = [baseClass, variantClass(action.variant), disabled ? "opacity-50 pointer-events-none" : "", className]
    .filter(Boolean)
    .join(" ")

  // If action is a link
  if (action.href) {
    const isExternal = Boolean(action.external)
    if (isExternal) {
      return (
        <a
          href={action.href}
          className={classes}
          target="_blank"
          rel="noopener noreferrer"
        >
          {leftIcon}
          {action.label}
        </a>
      )
    }

    // internal link
    return (
      <Link href={action.href} className={classes}>
        {leftIcon}
        {action.label}
      </Link>
    )
  }

  const onClick: MouseEventHandler<HTMLButtonElement> = (e) => {
    e.preventDefault()
    if (disabled) return
    action.onClick?.()
  }

  return (
    <button type="button" className={classes} onClick={onClick} disabled={disabled}>
      {leftIcon}
      {action.label}
    </button>
  )
}
