import { NextResponse } from "next/server"
import { B2B_COLLECTIONS, type B2bApplication, type B2bProfile } from "@/lib/b2b"
import { b2bSessionErrorResponse, resolveB2bApiSession } from "@/lib/b2bApiAuth"

export const runtime = "nodejs"

function isMissingCollection(err: unknown): boolean {
  const status = (err as { status?: number })?.status
  return status === 404 || status === 400
}

export async function GET(req: Request) {
  const resolved = await resolveB2bApiSession(req)
  if (!resolved.ok) {
    return b2bSessionErrorResponse(resolved)
  }

  const { userId, adminPb } = resolved.session
  let collectionsReady = true

  const safe = async <T>(fn: () => Promise<T>, fallback: T): Promise<T> => {
    try {
      return await fn()
    } catch (err) {
      if (isMissingCollection(err)) collectionsReady = false
      return fallback
    }
  }

  const profile = await safe(
    async () => {
      const list = await adminPb.collection(B2B_COLLECTIONS.profiles).getList<B2bProfile>(1, 1, {
        filter: `user = "${userId}"`,
        expand: "tier",
      })
      return list.items[0] ?? null
    },
    null,
  )

  const pending = await safe(async () => {
    const list = await adminPb.collection(B2B_COLLECTIONS.applications).getFullList<B2bApplication>({
      filter: `user = "${userId}" && status = "pending"`,
    })
    return [...list].sort((a, b) => String(b.created || "").localeCompare(String(a.created || "")))[0] ?? null
  }, null)

  const history = await safe(async () => {
    const list = await adminPb.collection(B2B_COLLECTIONS.applications).getFullList<B2bApplication>({
      filter: `user = "${userId}"`,
    })
    return [...list].sort((a, b) => String(b.created || "").localeCompare(String(a.created || "")))
  }, [])

  return NextResponse.json({
    collectionsReady,
    profile,
    pending,
    lastApplication: history[0] ?? null,
  })
}
