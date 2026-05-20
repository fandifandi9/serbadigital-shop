import { Suspense } from "react"
import CheckoutClient from "./CheckoutClient"

export default function CheckoutPage() {
  // useSearchParams() inside CheckoutClient requires Suspense boundary for static export.
  return (
    <Suspense fallback={<div className="p-10 text-gray-500">Loading checkout...</div>}>
      <CheckoutClient />
    </Suspense>
  )
}
