import { NextResponse } from "next/server"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"

export async function POST(req: Request) {
  try {
    const { token, uid, password, passwordConfirm } = await req.json()

    if (!token || !uid || !password || !passwordConfirm) {
      return NextResponse.json({ error: "All fields required" }, { status: 400 })
    }

    if (password !== passwordConfirm) {
      return NextResponse.json({ error: "Passwords do not match" }, { status: 400 })
    }

    if (password.length < 8) {
      return NextResponse.json({ error: "Password must be at least 8 characters" }, { status: 400 })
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
      return NextResponse.json({ error: "Invalid or expired link" }, { status: 400 })
    }

    if (user.password_reset_token !== token) {
      return NextResponse.json({ error: "Invalid or expired link" }, { status: 400 })
    }

    const expiresAt = new Date(user.password_reset_expires || 0)
    if (Date.now() > expiresAt.getTime()) {
      return NextResponse.json({ error: "Link expired, please request a new one" }, { status: 400 })
    }

    await pb.collection("users").update(uid, {
      password,
      passwordConfirm,
      password_reset_token: "",
      password_reset_expires: "",
    })

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error("[ResetPassword]", err)
    return NextResponse.json({ error: "Internal error" }, { status: 500 })
  }
}
