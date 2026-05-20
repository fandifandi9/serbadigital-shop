"use client"

import { Suspense } from "react"
import AffiliateRefCapture from "@/components/AffiliateRefCapture"

export default function AffiliateRefCaptureBoundary() {
  return (
    <Suspense fallback={null}>
      <AffiliateRefCapture />
    </Suspense>
  )
}
