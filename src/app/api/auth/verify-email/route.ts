import { NextResponse } from "next/server"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"
import { sendAuthEmail } from "@/email/services/emailService"
import { EMAIL_CONFIG } from "@/email/config"

export async function POST(req: Request) {
  try {
    const { token, uid } = await req.json()
    if (!token || !uid) {
      return NextResponse.json({ error: "Token and uid required" }, { status: 400 })
    }

    const pb = createServerPocketBase()
    const ok = await ensurePocketBaseAdmin(pb)
    if (!ok) {
      return NextResponse.json({ error: "Server auth failed" }, { status: 500 })
    }

    let user
    try {
      user = await pb.collection("users").getOne(uid)
    } catch {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    if (user.verified) {
      return NextResponse.json({ already: true, verified: true })
    }

    if (user.email_verify_token !== token) {
      return NextResponse.json({ error: "Invalid or expired token" }, { status: 400 })
    }

    const expiresAt = new Date(user.email_verify_expires || 0)
    if (Date.now() > expiresAt.getTime()) {
      return NextResponse.json({ error: "Token expired" }, { status: 400 })
    }

    await pb.collection("users").update(uid, {
      verified: true,
      email_verify_token: "",
      email_verify_expires: "",
    })

    // Send welcome email
    try {
      await sendAuthEmail(
        user.email,
        "welcome",
        {
          name: user.name || "Pelanggan",
          loginUrl: EMAIL_CONFIG.appUrl,
        },
        "Selamat Datang di SERBADIGITAL!",
      )
    } catch {
      // Welcome email is non-critical
    }

    return NextResponse.json({ verified: true })
  } catch (err) {
    console.error("[VerifyEmail]", err)
    return NextResponse.json({ error: "Internal error" }, { status: 500 })
  }
}
