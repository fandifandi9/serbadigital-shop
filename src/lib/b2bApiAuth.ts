import PocketBase from "pocketbase"
import { getAuthenticatedUserId } from "@/lib/apiSecurity"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"

export type B2bApiSession = {
  userId: string
  adminPb: PocketBase
}

export type B2bApiSessionResult =
  | { ok: true; session: B2bApiSession }
  | { ok: false; reason: "unauthorized" | "server_config" }

/** Validasi token user + siapkan PocketBase dengan hak admin (instance terpisah). */
export async function resolveB2bApiSession(req: Request): Promise<B2bApiSessionResult> {
  const userId = await getAuthenticatedUserId(req.headers.get("authorization"))
  if (!userId) return { ok: false, reason: "unauthorized" }

  const adminPb = createServerPocketBase()
  if (!(await ensurePocketBaseAdmin(adminPb))) {
    return { ok: false, reason: "server_config" }
  }

  return { ok: true, session: { userId, adminPb } }
}

export async function getB2bApiSession(req: Request): Promise<B2bApiSession | null> {
  const result = await resolveB2bApiSession(req)
  return result.ok ? result.session : null
}

export function b2bSessionErrorResponse(result: Extract<B2bApiSessionResult, { ok: false }>) {
  if (result.reason === "server_config") {
    return Response.json(
      { error: "Konfigurasi server PocketBase admin belum lengkap (POCKETBASE_ADMIN_EMAIL / PASSWORD)." },
      { status: 500 },
    )
  }
  return Response.json({ error: "Unauthorized" }, { status: 401 })
}
