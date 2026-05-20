"use client"

import { useApp } from "@/context/AppContext"
import { useEffect } from "react"

export default function Toast() {
  const { toast, setToast } = useApp()

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => {
        setToast(null)
      }, 3000)

      return () => clearTimeout(timer)
    }
  }, [toast])

  if (!toast) return null

  return (
    <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50">
      <div
        className={`px-6 py-3 rounded-xl shadow-lg text-sm font-medium flex items-center gap-2 ${
          toast.type === "success"
            ? "bg-green-100 text-green-700"
            : toast.type === "error"
              ? "bg-red-100 text-red-700"
              : "bg-gray-100 text-gray-700"
        }`}
      >
        {toast.type === "success" ? "✅" : toast.type === "error" ? "❌" : "ℹ️"} {toast.message}
      </div>
    </div>
  )
}