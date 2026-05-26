import { pocketBaseAuthorizationHeader } from "@/lib/pocketbase"

export function adminApiHeaders(extra?: HeadersInit): HeadersInit {
  const token = pocketBaseAuthorizationHeader()
  return {
    ...(token ? { Authorization: token } : {}),
    ...extra,
  }
}

/** Fetch ke API admin dengan token PocketBase admin. */
export async function adminFetch(input: string, init?: RequestInit): Promise<Response> {
  return fetch(input, {
    ...init,
    headers: adminApiHeaders(init?.headers),
  })
}
