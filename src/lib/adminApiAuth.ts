import { createServerPocketBase } from "@/lib/pocketbaseServer"

export async function verifyAdminBearer(req: Request): Promise<boolean> {
  const hdr = req.headers.get("authorization") || ""
  const token = hdr.replace(/^Bearer\s+/i, "").trim()
  if (!token) return false

  const pb = createServerPocketBase()
  pb.authStore.save(token, null)

  try {
    const auth = await pb.collection("users").authRefresh()
    return String(auth.record?.role || "").toLowerCase() === "admin"
  } catch {
    return false
  }
}
