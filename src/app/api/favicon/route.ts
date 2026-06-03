import { loadFallbackBrandIconFile, loadStoreLogoFile } from "@/lib/storeLogoServer"

export const runtime = "nodejs"

/** Favicon dinamis — mengikuti Logo toko di admin (tanpa bocorkan settings). */
export async function GET() {
  const logo = await loadStoreLogoFile()
  const file = logo || (await loadFallbackBrandIconFile())

  return new Response(new Uint8Array(file.buffer), {
    headers: {
      "Content-Type": file.contentType,
      "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
      Pragma: "no-cache",
      Expires: "0",
    },
  })
}
