"use client"

import AdminProductsPage from "@/app/admin/products/page"

export default function AdminProductsListPage() {
  // Backward compatible route: /admin/products/list
  // Reuse the main products page.
  return <AdminProductsPage />
}


