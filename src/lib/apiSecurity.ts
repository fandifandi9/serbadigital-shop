import PocketBase from "pocketbase"
import { PB_URL_SERVER } from "@/lib/pocketbaseServer"

function extractBearerToken(authHeader: string | null): string {
  if (!authHeader) return ""
  const raw = String(authHeader).trim()
  if (!raw) return ""
  return raw.replace(/^Bearer\s+/i, "").trim()
}

/**
 * Validate PocketBase token by calling authRefresh and return user id.
 * This prevents trusting unsigned/forged JWT payloads.
 */
export async function getAuthenticatedUserId(authHeader: string | null): Promise<string | null> {
  const token = extractBearerToken(authHeader)
  if (!token) return null

  try {
    const pb = new PocketBase(PB_URL_SERVER)
    pb.authStore.save(token)
    await pb.collection("users").authRefresh()
    const uid = String(pb.authStore.model?.id || "").trim()
    return uid || null
  } catch {
    return null
  }
}

