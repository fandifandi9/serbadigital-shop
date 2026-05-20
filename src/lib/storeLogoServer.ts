import { BRAND_ICON_PATH } from "@/lib/siteBrand"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"
import { readFile } from "node:fs/promises"
import path from "node:path"
import sharp from "sharp"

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

    const raw = Buffer.from(await res.arrayBuffer())
    const buffer = await sharp(raw)
      .resize(64, 64, { fit: "contain", background: { r: 17, g: 24, b: 39, alpha: 1 } })
      .png()
      .toBuffer()
    return { buffer, contentType: "image/png" }
  } catch {
    return null
  }
}

export async function loadFallbackBrandIconFile(): Promise<StoreLogoFile> {
  const filePath = path.join(process.cwd(), "public", BRAND_ICON_PATH.replace(/^\//, ""))
  const buffer = await readFile(filePath)
  return { buffer, contentType: "image/svg+xml" }
}
