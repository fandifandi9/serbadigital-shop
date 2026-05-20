import { pocketBaseAuthorizationHeader } from "@/lib/pocketbase"

/**
 * Unduh / buka invoice PDF dengan token PocketBase (wajib login pemilik atau admin).
 */
export async function openInvoicePdf(
  orderId: string,
  options?: { download?: boolean; lang?: "EN" | "ID" | string },
): Promise<void> {
  const lang = options?.lang === "EN" ? "EN" : "ID"
  const auth = pocketBaseAuthorizationHeader()
  if (!auth) {
    window.alert(
      lang === "EN" ? "Please sign in to download the invoice." : "Silakan masuk untuk mengunduh invoice.",
    )
    return
  }

  const id = String(orderId || "").trim()
  if (!id) return

  const qs = options?.download ? "?download=1" : ""
  const res = await fetch(`/api/invoice/${encodeURIComponent(id)}${qs}`, {
    headers: { Authorization: auth },
  })

  if (!res.ok) {
    let msg = lang === "EN" ? "Failed to load invoice." : "Gagal memuat invoice."
    try {
      const data = (await res.json()) as { error?: string }
      if (data.error) msg = data.error
    } catch {
      /* ignore */
    }
    window.alert(msg)
    return
  }

  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  if (options?.download) {
    const a = document.createElement("a")
    a.href = url
    a.download = `invoice-${id}.pdf`
    a.click()
    URL.revokeObjectURL(url)
    return
  }

  window.open(url, "_blank", "noopener,noreferrer")
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
