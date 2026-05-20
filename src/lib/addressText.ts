export function normalizeAddressText(value: unknown): string {
  const raw = String(value ?? "")
    .replace(/\r?\n/g, " ")
    .replace(/\s+/g, " ")
    .trim()

  if (!raw) return ""

  // Hapus prefix/segmen "Alamat :" yang sering ikut terketik.
  const withoutLabel = raw
    .replace(/^alamat\s*:\s*/i, "")
    .replace(/\s+alamat\s*:\s*/gi, " ")
    .replace(/\s+/g, " ")
    .trim()

  return withoutLabel
}
