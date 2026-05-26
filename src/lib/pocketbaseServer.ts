import PocketBase from "pocketbase"

function resolvePocketBaseUrl(): string {
  const raw =
    process.env.PB_URL_SERVER?.trim() ||
    process.env.POCKETBASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_POCKETBASE_URL?.trim() ||
    ""
  if (raw) return raw.replace(/\/$/, "")
  if (process.env.NODE_ENV === "production") {
    throw new Error("PB_URL_SERVER not configured — set PB_URL_SERVER or NEXT_PUBLIC_POCKETBASE_URL")
  }
  return "http://127.0.0.1:8090"
}

/** URL PocketBase untuk route API server (sama dengan client). */
export const PB_URL_SERVER = resolvePocketBaseUrl()

const PB_ADMIN_EMAIL = process.env.POCKETBASE_ADMIN_EMAIL || ""
const PB_ADMIN_PASSWORD = process.env.POCKETBASE_ADMIN_PASSWORD || ""

export function createServerPocketBase() {
  return new PocketBase(PB_URL_SERVER)
}

export async function ensurePocketBaseAdmin(pb: PocketBase): Promise<boolean> {
  if (!PB_ADMIN_EMAIL || !PB_ADMIN_PASSWORD) return false
  if (pb.authStore.isValid) return true
  try {
    await pb.collection("_superusers").authWithPassword(PB_ADMIN_EMAIL, PB_ADMIN_PASSWORD)
    return true
  } catch (superErr) {
    // Fallback: akun admin toko (koleksi users) — tidak bisa buat koleksi baru,
    // tapi membantu diagnosa jika user salah memakai login toko.
    try {
      await pb.collection("users").authWithPassword(PB_ADMIN_EMAIL, PB_ADMIN_PASSWORD)
      if (String(pb.authStore.record?.role || "").toLowerCase() === "admin") {
        console.warn(
          "POCKETBASE_ADMIN: login users (admin) berhasil, bukan superuser. Untuk setup koleksi gunakan akun Admin PocketBase (_superusers), bukan akun login toko.",
        )
      }
    } catch {
      /* ignore */
    }
    if (process.env.NODE_ENV === "development") {
      console.error("POCKETBASE_ADMIN superuser auth gagal:", superErr)
    }
    return false
  }
}
