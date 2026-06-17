import { generateOpenGraphPng } from "@/lib/ogImage"

export const runtime = "nodejs"

/** OG / Twitter Card default — PNG 1200×630, logo SERBADIGITAL.ID resolusi tinggi. */
export async function GET() {
  try {
    const png = await generateOpenGraphPng()
    return new Response(new Uint8Array(png), {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      },
    })
  } catch (err) {
    console.error("[og-image] generate failed:", err)
    return new Response("OG image unavailable", { status: 500 })
  }
}
