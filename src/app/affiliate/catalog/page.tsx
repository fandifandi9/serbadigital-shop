import { redirect } from "next/navigation"

export default function AffiliateCatalogRedirect() {
  redirect("/affiliate?tab=products")
}
