import { NextResponse } from "next/server"
import { detectPartnerConflict } from "@/lib/b2bMutualExclusion"
import { b2bSessionErrorResponse, resolveB2bApiSession } from "@/lib/b2bApiAuth"

export const runtime = "nodejs"

export async function GET(req: Request) {
  const resolved = await resolveB2bApiSession(req)
  if (!resolved.ok) {
    return b2bSessionErrorResponse(resolved)
  }

  const conflict = await detectPartnerConflict(resolved.session.adminPb, resolved.session.userId)
  return NextResponse.json({ conflict })
}
