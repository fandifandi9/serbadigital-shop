import { NextResponse } from "next/server"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"
import { escapePbFilterValue, normalizeEmailForAuth } from "@/lib/emailAuth"
import { checkRateLimit } from "@/lib/rateLimit"

export const runtime = "nodejs"

export async function POST(req: Request) {
  try {
    const rl = checkRateLimit(req, "api:check-email", 20, 60_000)
    if (!rl.ok) {
      return NextResponse.json({ error: "Terlalu banyak permintaan." }, { status: 429 })
    }
    const body = (await req.json().catch(() => ({}))) as { email?: string }
    const email = normalizeEmailForAuth(String(body.email || ""))
    if (!email || !email.includes("@")) {
      return NextResponse.json({ error: "Email tidak valid" }, { status: 400 })
    }

    const pb = createServerPocketBase()
    if (!(await ensurePocketBaseAdmin(pb))) {
      return NextResponse.json({ error: "Server tidak siap" }, { status: 500 })
    }

    const emailEsc = escapePbFilterValue(email)
    try {
      await pb.collection("users").getFirstListItem(`email = "${emailEsc}"`)
      return NextResponse.json({ exists: true })
    } catch {
      return NextResponse.json({ exists: false })
    }
  } catch {
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
