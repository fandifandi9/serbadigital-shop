import sharp from "sharp"

const DEFAULT_SIZE = 32
const MAX_SIZE = 512
const BG_TOLERANCE = 48

type Rgb = { r: number; g: number; b: number }

export function clampLogoSize(raw: string | null | undefined, fallback = DEFAULT_SIZE): number {
  const n = Number(raw)
  if (!Number.isFinite(n) || n <= 0) return fallback
  return Math.min(MAX_SIZE, Math.max(16, Math.round(n)))
}

function avgCornerColor(data: Uint8Array, width: number, height: number, channels: number): Rgb {
  const corners = [
    [0, 0],
    [width - 1, 0],
    [0, height - 1],
    [width - 1, height - 1],
  ]
  let r = 0
  let g = 0
  let b = 0
  for (const [x, y] of corners) {
    const i = (y * width + x) * channels
    r += data[i]
    g += data[i + 1]
    b += data[i + 2]
  }
  const n = corners.length
  return { r: Math.round(r / n), g: Math.round(g / n), b: Math.round(b / n) }
}

function colorDistance(a: Rgb, b: Rgb): number {
  return Math.sqrt((a.r - b.r) ** 2 + (a.g - b.g) ** 2 + (a.b - b.b) ** 2)
}

function isBackgroundPixel(px: Rgb, bg: Rgb): boolean {
  if (colorDistance(px, bg) <= BG_TOLERANCE) return true
  return px.r >= 248 && px.g >= 248 && px.b >= 248
}

/** Hapus latar (putih/krem) yang menyentuh tepi — logo di tengah tetap utuh. */
function stripEdgeBackground(
  data: Uint8Array,
  width: number,
  height: number,
  channels: number,
  bg: Rgb,
) {
  const visited = new Uint8Array(width * height)
  const queue: number[] = []

  const tryPush = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return
    const idx = y * width + x
    if (visited[idx]) return
    const i = idx * channels
    const px: Rgb = { r: data[i], g: data[i + 1], b: data[i + 2] }
    if (!isBackgroundPixel(px, bg)) return
    visited[idx] = 1
    queue.push(idx)
  }

  for (let x = 0; x < width; x++) {
    tryPush(x, 0)
    tryPush(x, height - 1)
  }
  for (let y = 0; y < height; y++) {
    tryPush(0, y)
    tryPush(width - 1, y)
  }

  while (queue.length > 0) {
    const idx = queue.pop()!
    const x = idx % width
    const y = (idx - x) / width
    const i = idx * channels
    data[i + 3] = 0
    tryPush(x - 1, y)
    tryPush(x + 1, y)
    tryPush(x, y - 1)
    tryPush(x, y + 1)
  }
}

/**
 * Logo toko → PNG transparan (tanpa kotak putih), ukuran bebas untuk favicon / navbar / admin.
 */
export async function processLogoPng(buffer: Buffer, size = DEFAULT_SIZE): Promise<Buffer> {
  const side = clampLogoSize(String(size), DEFAULT_SIZE)

  let pipeline = sharp(buffer, { failOn: "none" }).rotate().ensureAlpha()

  try {
    pipeline = pipeline.trim({ threshold: 12, background: { r: 255, g: 255, b: 255, alpha: 1 } })
  } catch {
    /* trim gagal jika gambar homogen — lanjut */
  }

  const { data, info } = await pipeline
    .resize(side, side, {
      fit: "contain",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .raw()
    .toBuffer({ resolveWithObject: true })

  const pixels = new Uint8Array(data)
  const channels = info.channels
  const bg = avgCornerColor(pixels, info.width, info.height, channels)
  stripEdgeBackground(pixels, info.width, info.height, channels, bg)

  return sharp(Buffer.from(pixels), {
    raw: {
      width: info.width,
      height: info.height,
      channels: info.channels,
    },
  })
    .png({ compressionLevel: 9, force: true })
    .toBuffer()
}

export async function processFaviconPng(buffer: Buffer): Promise<Buffer> {
  return processLogoPng(buffer, 32)
}
