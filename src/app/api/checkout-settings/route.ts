import { NextResponse } from "next/server"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"

export const runtime = "nodejs"

/** Pengaturan pembayaran untuk halaman checkout (publik, tanpa secret gateway). */
export async function GET() {
  try {
    const pb = createServerPocketBase()
    const adminOk = await ensurePocketBaseAdmin(pb)
    if (!adminOk) {
      return NextResponse.json({ error: "Server tidak dikonfigurasi" }, { status: 500 })
    }

    const s = await pb.collection("settings").getFirstListItem<{
      payment_mode?: string
      bank_name?: string
      account_number?: string
      account_holder?: string
      gateway_provider?: string
    }>("id != ''")

    const payment_mode = String(s.payment_mode || "").toLowerCase()
    if (payment_mode !== "manual" && payment_mode !== "gateway") {
      return NextResponse.json({ error: "Metode pembayaran belum disetting admin" }, { status: 404 })
    }

    if (payment_mode === "manual") {
      const bank_name = String(s.bank_name || "").trim()
      const account_number = String(s.account_number || "").trim()
      const account_holder = String(s.account_holder || "").trim()
      if (!bank_name || !account_number || !account_holder) {
        return NextResponse.json(
          { error: "Rekening transfer belum lengkap di Admin → Pengaturan pembayaran" },
          { status: 404 },
        )
      }
    }

    return NextResponse.json(
      {
        payment_mode,
        bank_name: String(s.bank_name || "").trim(),
        account_number: String(s.account_number || "").trim(),
        account_holder: String(s.account_holder || "").trim(),
        gateway_provider: String(s.gateway_provider || "midtrans").trim().toLowerCase(),
      },
      {
        headers: { "Cache-Control": "private, no-store" },
      },
    )
  } catch {
    return NextResponse.json({ error: "Pengaturan pembayaran tidak ditemukan" }, { status: 404 })
  }
}
