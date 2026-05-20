/** Role yang boleh memakai toko (bukan panel admin). */
export const STOREFRONT_ROLES = new Set(["customer", "reseller", "affiliate"])

export function isStorefrontRole(role?: string | null): boolean {
  return STOREFRONT_ROLES.has(String(role || "").trim().toLowerCase())
}

export function isAdminRole(role?: string | null): boolean {
  return String(role || "").trim().toLowerCase() === "admin"
}

/** ID user untuk fitur toko — sesi admin tidak dihitung. */
export function storefrontUserIdFromRecord(
  record?: { id?: string; role?: string } | null
): string | null {
  if (!record?.id || !isStorefrontRole(record.role)) return null
  return record.id
}
