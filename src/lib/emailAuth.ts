/** Normalisasi email untuk login/daftar — hindari duplikat karena huruf besar/kecil. */
export function normalizeEmailForAuth(email: string): string {
  return email.trim().toLowerCase()
}

export function escapePbFilterValue(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')
}

const DOMAIN_TYPOS: Record<string, string> = {
  "gmial.com": "gmail.com",
  "gmai.com": "gmail.com",
  "gamil.com": "gmail.com",
  "gnail.com": "gmail.com",
  "yaho.com": "yahoo.com",
  "yahooo.com": "yahoo.com",
  "hotmial.com": "hotmail.com",
  "outlok.com": "outlook.com",
}

/** Saran perbaikan typo domain umum (gmial → gmail). */
export function suggestEmailTypoFix(email: string): string | null {
  const normalized = normalizeEmailForAuth(email)
  const at = normalized.lastIndexOf("@")
  if (at < 1) return null
  const local = normalized.slice(0, at)
  const domain = normalized.slice(at + 1)
  const fix = DOMAIN_TYPOS[domain]
  if (!fix || fix === domain) return null
  return `${local}@${fix}`
}
