import { loadFallbackBrandIconFile, loadStoreLogoFile } from "@/lib/storeLogoServer"

export const runtime = "nodejs"

/** Favicon dinamis — mengikuti Logo toko di admin (tanpa bocorkan settings). */
export async function GET() {
  const logo = await loadStoreLogoFile()
  const file = logo || (await loadFallbackBrandIconFile())

  return new Response(new Uint8Array(file.buffer), {
    headers: {
      "Content-Type": file.contentType,
      "Cache-Control": "public, max-age=120, stale-while-revalidate=300",
    },
  })
}
