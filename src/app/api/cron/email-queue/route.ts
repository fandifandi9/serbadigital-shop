import { NextResponse } from "next/server"
import { processEmailQueue } from "@/email/services/emailQueue"
import { EMAIL_CONFIG } from "@/email/config"

export async function POST(req: Request) {
  const authHeader = req.headers.get("authorization") || ""
  const expectedSecret = EMAIL_CONFIG.queue.cronSecret

  if (expectedSecret && authHeader !== `Bearer ${expectedSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const stats = await processEmailQueue()
  return NextResponse.json(stats)
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const secret = searchParams.get("secret") || ""
  const expectedSecret = EMAIL_CONFIG.queue.cronSecret

  if (expectedSecret && secret !== expectedSecret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const stats = await processEmailQueue()
  return NextResponse.json(stats)
}
