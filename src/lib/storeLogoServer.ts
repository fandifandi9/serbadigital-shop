import { BRAND_ICON_PATH } from "@/lib/siteBrand"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"
import { readFile } from "node:fs/promises"
import path from "node:path"

export type StoreLogoFile = {
  buffer: Buffer
  contentType: string
}

/** Logo toko dari PocketBase untuk favicon / OG server-side. */
export async function loadStoreLogoFile(): Promise<StoreLogoFile | null> {
  try {
    const pb = createServerPocketBase()
    const adminOk = await ensurePocketBaseAdmin(pb)
    if (!adminOk) return null

    const s = await pb.collection("settings").getFirstListItem<{
      id: string
      store_logo?: string
    }>("id != ''")

    const logoFile = String(s.store_logo || "").trim()
    if (!logoFile) return null

    const url = pb.files.getURL(s, logoFile)
    const res = await fetch(url, { cache: "no-store" })
    if (!res.ok) return null

    const contentType = String(res.headers.get("content-type") || "image/png").toLowerCase()
    const buffer = Buffer.from(await res.arrayBuffer())
    return {
      buffer,
      contentType: contentType.includes("image/") ? contentType : "image/png",
    }
  } catch {
    return null
  }
}

export async function loadFallbackBrandIconFile(): Promise<StoreLogoFile> {
  const filePath = path.join(process.cwd(), "public", BRAND_ICON_PATH.replace(/^\//, ""))
  const buffer = await readFile(filePath)
  return { buffer, contentType: "image/svg+xml" }
}
