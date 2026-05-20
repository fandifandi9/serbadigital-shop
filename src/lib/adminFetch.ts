import { pocketBaseAuthorizationHeader } from "@/lib/pocketbase"

export function adminApiHeaders(extra?: HeadersInit): HeadersInit {
  const token = pocketBaseAuthorizationHeader()
  return {
    ...(token ? { Authorization: token } : {}),
    ...extra,
  }
}
