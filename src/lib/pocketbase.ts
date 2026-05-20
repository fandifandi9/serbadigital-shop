import PocketBase from "pocketbase"

export const PB_URL =
  process.env.NEXT_PUBLIC_POCKETBASE_URL ||
  (typeof window !== "undefined" && window.location.hostname === "localhost"
    ? "http://localhost:8090"
    : "http://127.0.0.1:8090")

export const pb = new PocketBase(PB_URL)

pb.autoCancellation(false)

export const pbFile = (collection: string, recordId: string, file: string) =>
  `${PB_URL}/api/files/${collection}/${recordId}/${file}`

/** Header `Authorization` untuk pemanggilan API Next.js yang forward ke PocketBase. */
export function pocketBaseAuthorizationHeader(): string | null {
  if (typeof window === "undefined") return null
  const t = (pb.authStore.token || "").trim()
  if (!t) return null
  return t.toLowerCase().startsWith("bearer ") ? t : `Bearer ${t}`
}
