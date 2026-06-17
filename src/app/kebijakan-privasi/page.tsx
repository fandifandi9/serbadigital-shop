"use client"

import { useEffect } from "react"
import LegalPageShell from "@/components/legal/LegalPageShell"
import { useApp } from "@/context/AppContext"
import { BRAND_NAME } from "@/lib/siteBrand"
import { getLegalCopy } from "@/lib/legalContent"

export default function KebijakanPrivasiPage() {
  const { lang } = useApp()
  const copy = getLegalCopy("privacy", lang)

  useEffect(() => {
    document.title = `${copy.metaTitle} | ${BRAND_NAME}`
  }, [copy.metaTitle])

  return <LegalPageShell pageKey="privacy" />
}
