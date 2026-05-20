import type PocketBase from "pocketbase"
import { PB_URL_SERVER } from "@/lib/pocketbaseServer"

export async function pocketbaseAdminRequest(
  pb: PocketBase,
  path: string,
  init?: RequestInit,
): Promise<Response> {
  const token = pb.authStore.token
  if (!token) throw new Error("PocketBase admin belum login")

  const url = `${PB_URL_SERVER}${path.startsWith("/") ? path : `/${path}`}`
  const headers = new Headers(init?.headers)
  headers.set("Authorization", token)

  const body = init?.body
  if (body && !(body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json")
  }

  return fetch(url, { ...init, headers })
}

export async function pocketbaseCollectionExists(pb: PocketBase, name: string): Promise<boolean> {
  const byName = await pocketbaseAdminRequest(pb, `/api/collections/${encodeURIComponent(name)}`)
  if (byName.ok) return true
  if (byName.status !== 404) {
    const listRes = await pocketbaseAdminRequest(pb, `/api/collections?page=1&perPage=500`)
    if (!listRes.ok) return false
    const data = (await listRes.json()) as { items?: { name?: string }[] }
    return (data.items || []).some((c) => c.name === name)
  }
  return false
}
