import { NextResponse } from "next/server"
import { verifyAdminBearer } from "@/lib/adminApiAuth"
import { ensureComparePriceVarianField } from "@/lib/productVariantsSetup"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"

export const runtime = "nodejs"

/** Setup field harga coret varian — dipanggil dari admin (sudah login). */
export async function POST(req: Request) {
  if (!(await verifyAdminBearer(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const pb = createServerPocketBase()
  if (!(await ensurePocketBaseAdmin(pb))) {
    return NextResponse.json({ error: "Server admin auth failed" }, { status: 503 })
  }

  const result = await ensureComparePriceVarianField(pb)
  const ok = !result.startsWith("error:")
  return NextResponse.json({ ok, message: result })
}
