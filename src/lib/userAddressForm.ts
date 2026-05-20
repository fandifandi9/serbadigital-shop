import { normalizeAddressText } from "@/lib/addressText"
import type { UserAddressRecord } from "@/lib/userAddresses"

/** Format form alamat — sama di checkout & Profil → Alamat Saya. */
export type UserAddressFormState = {
  label: string
  recipient_name: string
  phone: string
  email: string
  full_address: string
  city: string
  province: string
  postal_code: string
  notes: string
  is_default: boolean
}

export function emptyAddressForm(email = ""): UserAddressFormState {
  return {
    label: "Rumah",
    recipient_name: "",
    phone: "",
    email,
    full_address: "",
    city: "",
    province: "",
    postal_code: "",
    notes: "",
    is_default: false,
  }
}

export function addressRecordToForm(
  record: Partial<UserAddressRecord>,
  fallbackEmail = ""
): UserAddressFormState {
  return {
    label: String(record.label || "Rumah").trim() || "Rumah",
    recipient_name: String(record.recipient_name || "").trim(),
    phone: String(record.phone || "").trim(),
    email: String(record.email || fallbackEmail).trim(),
    full_address: normalizeAddressText(String(record.full_address || "")),
    city: String(record.city || "").trim(),
    province: String(record.province || "").trim(),
    postal_code: String(record.postal_code || "").trim(),
    notes: String(record.notes || "").trim(),
    is_default: Boolean(record.is_default),
  }
}

export function addressFormToRecordPayload(userId: string, form: UserAddressFormState) {
  return {
    user_id: userId,
    label: form.label.trim() || "Rumah",
    recipient_name: form.recipient_name.trim(),
    phone: form.phone.trim(),
    email: form.email.trim(),
    full_address: normalizeAddressText(form.full_address),
    city: form.city.trim(),
    province: form.province.trim(),
    postal_code: form.postal_code.trim(),
    notes: form.notes.trim(),
    is_default: form.is_default,
  }
}

export function formatCityProvincePostal(city?: string, province?: string, postalCode?: string): string {
  const c = String(city || "").trim()
  const p = String(province || "").trim()
  const z = String(postalCode || "").trim()
  const tail = [p, z].filter(Boolean).join(" ")
  if (c && tail) return `${c}, ${tail}`
  return c || tail || ""
}

/** Lokasi pengiriman dari field pesanan (kota / provinsi / kode pos terpisah atau legacy di `city`). */
export function formatOrderShippingLocation(order: {
  city?: string
  province?: string
  postal_code?: string
}): string {
  const cityRaw = String(order.city || "").trim()
  const province = String(order.province || "").trim()
  const postal = String(order.postal_code || "").trim()
  if (province || postal) {
    const cityName = cityRaw.includes(",") ? cityRaw.split(",")[0].trim() : cityRaw
    return formatCityProvincePostal(cityName, province, postal)
  }
  return cityRaw
}

/** Jalan saja — baris lokasi (kota, provinsi, kode pos) dipisah jika tersimpan di `address`. */
export function splitOrderStreetAndLocation(address?: string, locationLine?: string): {
  street: string
  location: string
} {
  const loc = String(locationLine || "").trim()
  const raw = normalizeAddressText(String(address || ""))
  if (!raw) return { street: "", location: loc }
  if (!loc) return { street: raw, location: "" }
  if (raw === loc) return { street: "", location: loc }
  if (raw.endsWith(loc)) {
    const street = normalizeAddressText(raw.slice(0, -loc.length).replace(/\n$/, ""))
    return { street, location: loc }
  }
  const lines = raw.split(/\n+/).map((l) => l.trim()).filter(Boolean)
  if (lines.length >= 2 && lines[lines.length - 1] === loc) {
    return { street: lines.slice(0, -1).join(", "), location: loc }
  }
  return { street: raw, location: loc }
}

/** Field pesanan PocketBase — kota, provinsi, kode pos; lokasi juga disalin ke `city` & baris kedua `address`. */
export function buildOrderShippingFieldsFromAddressForm(form: UserAddressFormState) {
  const street = normalizeAddressText(form.full_address)
  const locationLine = formatCityProvincePostal(form.city, form.province, form.postal_code)
  const addressWithLocation = locationLine
    ? street
      ? `${street}\n${locationLine}`
      : locationLine
    : street

  return {
    name: form.recipient_name.trim(),
    email: form.email.trim(),
    phone: form.phone.trim(),
    address: addressWithLocation,
    city: form.city.trim() || locationLine,
    province: form.province.trim(),
    postal_code: form.postal_code.trim(),
    buyer_note: form.notes.trim(),
  }
}

export function validateAddressForm(form: UserAddressFormState, en = false): string | null {
  if (!form.recipient_name.trim()) return en ? "Recipient name is required." : "Nama penerima wajib diisi."
  if (!form.phone.trim()) return en ? "Phone is required." : "No. HP wajib diisi."
  if (!form.email.trim()) return en ? "Email is required." : "Email wajib diisi."
  if (!form.email.includes("@")) return en ? "Invalid email." : "Format email tidak valid."
  if (!form.full_address.trim()) return en ? "Full address is required." : "Alamat lengkap wajib diisi."
  if (!form.city.trim()) return en ? "City is required." : "Kota wajib diisi."
  return null
}

export function formatAddressPreviewLine(addr: Partial<UserAddressRecord>): string {
  const parts = [
    addr.recipient_name,
    addr.phone,
    normalizeAddressText(addr.full_address),
    formatCityProvincePostal(addr.city, addr.province, addr.postal_code),
  ].filter(Boolean)
  return parts.join(" · ")
}

export function formatAddressPreviewDetail(addr: Partial<UserAddressRecord>): string[] {
  const lines: string[] = []
  const head = [addr.recipient_name, addr.phone].filter(Boolean).join(" · ")
  if (head) lines.push(head)
  const street = normalizeAddressText(addr.full_address)
  if (street) lines.push(street)
  const loc = formatCityProvincePostal(addr.city, addr.province, addr.postal_code)
  if (loc) lines.push(loc)
  const note = String(addr.notes || "").trim()
  if (note) lines.push(`Catatan: ${note}`)
  return lines
}

export function formatAdminOrderAddressBlock(order: {
  name?: string
  phone?: string
  address?: string
  city?: string
  province?: string
  postal_code?: string
  buyer_note?: string
  note?: string
}): string {
  const locationLine = formatOrderShippingLocation(order)
  const { street } = splitOrderStreetAndLocation(order.address, locationLine)
  const lines: string[] = []

  const head = [order.name, order.phone].filter(Boolean).join(" · ")
  if (head) lines.push(head)
  if (street) lines.push(street)

  const city = String(order.city || "").trim()
  const province = String(order.province || "").trim()
  const postal = String(order.postal_code || "").trim()

  if (province || postal) {
    if (city) lines.push(`Kota: ${city}`)
    if (province) lines.push(`Provinsi: ${province}`)
    if (postal) lines.push(`Kode pos: ${postal}`)
  } else if (locationLine) {
    lines.push(locationLine)
  }

  const note = String(order.buyer_note || order.note || "").trim()
  if (note) lines.push(`Catatan: ${note}`)
  return lines.join("\n")
}
