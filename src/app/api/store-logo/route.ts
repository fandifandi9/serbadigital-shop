import { clampLogoSize, processLogoPng } from "@/lib/faviconImage"
import { loadFallbackBrandIconFile, loadStoreLogoFile } from "@/lib/storeLogoServer"

export const runtime = "nodejs"

/** Logo toko untuk navbar / admin sidebar — PNG transparan. ?size=128 (default) */
export async function GET(req: Request) {
  const size = clampLogoSize(new URL(req.url).searchParams.get("size"), 128)
  const logo = await loadStoreLogoFile()
  const file = logo || (await loadFallbackBrandIconFile())

  try {
    const png = await processLogoPng(file.buffer, size)
    return new Response(new Uint8Array(png), {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      },
    })
  } catch (err) {
    console.error("[store-logo] process failed:", err)
    return new Response(new Uint8Array(file.buffer), {
      headers: {
        "Content-Type": file.contentType,
        "Cache-Control": "no-store",
      },
    })
  }
}
