import { pb } from "@/lib/pocketbase"
import {
  addressFormToRecordPayload,
  addressRecordToForm,
  formatAddressPreviewDetail,
  formatAddressPreviewLine,
  type UserAddressFormState,
} from "@/lib/userAddressForm"

export const USER_ADDRESSES_COLLECTION = "user_addresses"

export type UserAddressRecord = {
  id: string
  user_id: string
  label?: string
  recipient_name?: string
  phone?: string
  email?: string
  full_address?: string
  city?: string
  province?: string
  postal_code?: string
  notes?: string
  is_default?: boolean
}

export type CheckoutAddressForm = UserAddressFormState

export { formatAddressPreviewLine, formatAddressPreviewDetail }

function escapePbFilterValue(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')
}

export async function fetchUserAddresses(userId: string): Promise<UserAddressRecord[]> {
  const uid = escapePbFilterValue(userId)
  const res = await pb.collection(USER_ADDRESSES_COLLECTION).getFullList<UserAddressRecord>({
    filter: `user_id = "${uid}"`,
    sort: "-is_default,-created",
  })
  return Array.isArray(res) ? res : []
}

async function unsetOtherDefaults(userId: string, exceptId?: string) {
  const list = await fetchUserAddresses(userId)
  for (const row of list) {
    if (!row.is_default || row.id === exceptId) continue
    try {
      await pb.collection(USER_ADDRESSES_COLLECTION).update(row.id, { is_default: false })
    } catch {
      /* ignore */
    }
  }
}

/**
 * Simpan / perbarui alamat checkout ke user_addresses (format sama dengan Profil → Alamat Saya).
 */
export async function persistCheckoutAddress(params: {
  userId: string
  form: UserAddressFormState
  addresses: UserAddressRecord[]
  selectedAddressId: string | "new" | null
}): Promise<{ addressId: string; addresses: UserAddressRecord[] }> {
  const { userId, form, addresses, selectedAddressId } = params
  const payload = addressFormToRecordPayload(userId, form)

  if (selectedAddressId && selectedAddressId !== "new") {
    const existing = addresses.find((a) => a.id === selectedAddressId)
    if (existing) {
      if (payload.is_default) {
        await unsetOtherDefaults(userId, existing.id)
      }
      await pb.collection(USER_ADDRESSES_COLLECTION).update(existing.id, payload)
      const nextList = await fetchUserAddresses(userId)
      return { addressId: existing.id, addresses: nextList }
    }
  }

  const makeDefault = addresses.length === 0 || !addresses.some((a) => a.is_default === true)
  const createPayload = {
    ...payload,
    label: payload.label || (makeDefault ? "Utama" : "Rumah"),
    is_default: makeDefault ? true : payload.is_default,
  }

  if (createPayload.is_default) {
    await unsetOtherDefaults(userId)
  }

  const created = await pb.collection(USER_ADDRESSES_COLLECTION).create<UserAddressRecord>(createPayload)
  const nextList = await fetchUserAddresses(userId)
  return { addressId: created.id, addresses: nextList }
}

export function checkoutFormFromRecord(record: UserAddressRecord, fallbackEmail = ""): UserAddressFormState {
  return addressRecordToForm(record, fallbackEmail)
}
