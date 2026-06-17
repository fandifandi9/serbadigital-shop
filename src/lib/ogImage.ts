import sharp from "sharp"
import { BRAND_NAME } from "@/lib/siteBrand"
import { loadFallbackBrandIconFile, loadStoreLogoFile } from "@/lib/storeLogoServer"
import { processLogoPng } from "@/lib/faviconImage"

export const OG_IMAGE_WIDTH = 1200
export const OG_IMAGE_HEIGHT = 630

const CANVAS_BG = { r: 248, g: 250, b: 252, alpha: 1 }

async function prepareLogo(maxWidth: number, maxHeight: number): Promise<{
  buffer: Buffer
  usedFallback: boolean
}> {
  const storeLogo = await loadStoreLogoFile()
  const usedFallback = !storeLogo
  const file = storeLogo || (await loadFallbackBrandIconFile())

  try {
    if (storeLogo) {
      const processed = await processLogoPng(file.buffer, 512)
      const buffer = await sharp(processed)
        .resize(maxWidth, maxHeight, {
          fit: "inside",
          background: { r: 0, g: 0, b: 0, alpha: 0 },
        })
        .png()
        .toBuffer()
      return { buffer, usedFallback }
    }
  } catch {
    /* fallback ke rasterisasi langsung */
  }

  const buffer = await sharp(file.buffer, { density: 300, failOn: "none" })
    .ensureAlpha()
    .resize(maxWidth, maxHeight, {
      fit: "inside",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toBuffer()

  return { buffer, usedFallback }
}

function brandNameSvg(width: number): Buffer {
  const fontSize = 52
  const height = fontSize + 16
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
  <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-family="system-ui,Segoe UI,sans-serif" font-size="${fontSize}" font-weight="700" fill="#111827">${BRAND_NAME}</text>
</svg>`
  return Buffer.from(svg)
}

/** PNG 1200×630 — logo toko resolusi tinggi untuk OG / Twitter Card. */
export async function generateOpenGraphPng(): Promise<Buffer> {
  const logoMaxW = 900
  const logoMaxH = 380
  const { buffer: logoPng, usedFallback } = await prepareLogo(logoMaxW, logoMaxH)
  const meta = await sharp(logoPng).metadata()
  const lw = meta.width || 1
  const lh = meta.height || 1

  const composites: sharp.OverlayOptions[] = []

  if (usedFallback) {
    const textBuf = brandNameSvg(OG_IMAGE_WIDTH)
    const textMeta = await sharp(textBuf).metadata()
    const textH = textMeta.height || 68
    const gap = 36
    const contentH = lh + gap + textH
    const startY = Math.round((OG_IMAGE_HEIGHT - contentH) / 2)
    composites.push(
      { input: logoPng, top: startY, left: Math.round((OG_IMAGE_WIDTH - lw) / 2) },
      { input: textBuf, top: startY + lh + gap, left: 0 },
    )
  } else {
    composites.push({
      input: logoPng,
      top: Math.round((OG_IMAGE_HEIGHT - lh) / 2),
      left: Math.round((OG_IMAGE_WIDTH - lw) / 2),
    })
  }

  return sharp({
    create: {
      width: OG_IMAGE_WIDTH,
      height: OG_IMAGE_HEIGHT,
      channels: 4,
      background: CANVAS_BG,
    },
  })
    .composite(composites)
    .png({ compressionLevel: 9 })
    .toBuffer()
}
