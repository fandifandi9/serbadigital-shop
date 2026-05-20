import { redirect } from "next/navigation"

export default function AffiliateEarningsRedirect() {
  redirect("/affiliate?tab=history")
}
