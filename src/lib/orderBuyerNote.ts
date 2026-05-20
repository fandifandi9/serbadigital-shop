import { pb } from "@/lib/pocketbase"

export type AddressWithNotes = {
  id?: string
  phone?: string
  notes?: string
  is_default?: boolean
}

/** Catatan dari alamat yang dipilih saat checkout. */
export function buyerNoteFromSelectedAddress(
  addresses: AddressWithNotes[],
  selectedAddressId: string | "new" | null | undefined
): string {
  if (!selectedAddressId || selectedAddressId === "new") return ""
  const addr = addresses.find((a) => a.id === selectedAddressId)
  return String(addr?.notes || "").trim()
}

type OrderNoteSource = {
  buyer_note?: string
  note?: string
  user_id?: string
  phone?: string
}

/** Catatan untuk label: dari pesanan, atau fallback buku alamat pelanggan. */
export async function resolveBuyerNoteForLabel(order: OrderNoteSource): Promise<string> {
  const fromOrder = String(order.buyer_note || order.note || "").trim()
  if (fromOrder) return fromOrder

  const userId = String(order.user_id || "").trim()
  if (!userId) return ""

  try {
    const addrs = await pb.collection("user_addresses").getFullList<AddressWithNotes>({
      filter: `user_id = "${userId}"`,
      sort: "-is_default,-created",
    })
    if (!addrs.length) return ""

    const orderPhone = String(order.phone || "").replace(/\D/g, "")
    const matched =
      (orderPhone
        ? addrs.find((a) => String(a.phone || "").replace(/\D/g, "") === orderPhone)
        : undefined) ||
      addrs.find((a) => a.is_default === true) ||
      addrs[0]

    return String(matched?.notes || "").trim()
  } catch {
    return ""
  }
}
