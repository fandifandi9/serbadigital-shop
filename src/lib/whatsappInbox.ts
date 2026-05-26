import { ADMIN_ACTIVITY_COLLECTION } from "@/lib/adminActivity"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"
import { normalizeJidToPhone } from "@/lib/whatsappBridge"

const CHAT_COLLECTION = "product_discussions"

function escapeFilterValue(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')
}

export function extractTextFromWhatsAppMessage(msg: Record<string, unknown> | undefined): string {
  if (!msg || typeof msg !== "object") return ""
  const m = msg as {
    conversation?: string
    extendedTextMessage?: { text?: string }
    imageMessage?: { caption?: string }
    videoMessage?: { caption?: string }
    buttonsResponseMessage?: { selectedDisplayText?: string }
    listResponseMessage?: { title?: string }
  }
  return (
    String(m.conversation || "").trim() ||
    String(m.extendedTextMessage?.text || "").trim() ||
    String(m.imageMessage?.caption || "").trim() ||
    String(m.videoMessage?.caption || "").trim() ||
    String(m.buttonsResponseMessage?.selectedDisplayText || "").trim() ||
    String(m.listResponseMessage?.title || "").trim() ||
    (m.imageMessage ? "[Gambar WhatsApp]" : "") ||
    (m.videoMessage ? "[Video WhatsApp]" : "") ||
    ""
  )
}

async function findUserIdByPhone(pb: ReturnType<typeof createServerPocketBase>, phone: string): Promise<string> {
  const digits = phone.replace(/\D/g, "")
  if (!digits) return ""
  const tail = digits.slice(-10)
  try {
    const users = await pb.collection("users").getList(1, 5, {
      filter: `phone ~ "${escapeFilterValue(tail)}" || whatsapp ~ "${escapeFilterValue(tail)}"`,
      fields: "id,phone,whatsapp",
    })
    return String(users.items?.[0]?.id || "").trim()
  } catch {
    return ""
  }
}

async function notifyAdminNewWhatsApp(
  pb: ReturnType<typeof createServerPocketBase>,
  recordId: string,
  title: string,
  preview: string,
  replaceExisting: boolean,
) {
  const refEsc = escapeFilterValue(recordId)
  try {
    if (replaceExisting) {
      const existing = await pb.collection(ADMIN_ACTIVITY_COLLECTION).getList(1, 1, {
        filter: `type = "discussion" && ref_id = "${refEsc}"`,
        sort: "-created",
      })
      const row = existing.items?.[0]
      if (row?.id) {
        await pb.collection(ADMIN_ACTIVITY_COLLECTION).update(row.id, {
          title: "Pesan WhatsApp",
          message: preview,
          is_read: false,
        })
        return
      }
    }
    await pb.collection(ADMIN_ACTIVITY_COLLECTION).create({
      type: "discussion",
      title: "Pesan WhatsApp",
      message: preview,
      link: "/admin/discussions",
      ref_id: recordId,
      is_read: false,
    })
  } catch {
    /* opsional */
  }
}

/** Simpan pesan masuk dari webhook bridge ke inbox admin (product_discussions). */
export async function persistInboundWhatsAppMessage(input: {
  remoteJid: string
  fromMe: boolean
  text: string
  pushName?: string
}): Promise<{ ok: boolean; skipped?: string; id?: string }> {
  if (input.fromMe || !input.text.trim()) {
    return { ok: true, skipped: "from_me_or_empty" }
  }

  const pb = createServerPocketBase()
  if (!(await ensurePocketBaseAdmin(pb))) {
    return { ok: false, skipped: "no_admin_pb" }
  }

  const phone = normalizeJidToPhone(input.remoteJid)
  if (!phone) return { ok: false, skipped: "invalid_jid" }

  const userId = await findUserIdByPhone(pb, phone)
  const displayName = (input.pushName || "").trim() || phone
  const message = input.text.trim().slice(0, 2500)
  const preview = `${displayName}: ${message.length > 80 ? `${message.slice(0, 80)}…` : message}`

  const base = {
    user_id: userId,
    user_name: displayName,
    product_id: "",
    product_name: "WhatsApp",
    message,
    admin_reply: "",
    status: "open",
    admin_seen: false,
    is_guest_contact: !userId,
    guest_contact_method: "wa",
    guest_contact_value: phone,
    needs_admin_followup: true,
  }

  // Satu baris per pesan masuk — riwayat chat tetap utuh di timeline admin.
  const record = await pb.collection(CHAT_COLLECTION).create(base)
  const id = String(record.id || "")
  if (id) await notifyAdminNewWhatsApp(pb, id, displayName, preview, false)
  return { ok: true, id }
}

export function resolveDiscussionWhatsAppPhone(row: {
  guest_contact_value?: string
  guest_contact_method?: string
  user_id?: string
}): string {
  if (String(row.guest_contact_method || "").toLowerCase() === "wa") {
    const v = String(row.guest_contact_value || "").replace(/\D/g, "")
    if (v) return v
  }
  const raw = String(row.guest_contact_value || "").replace(/\D/g, "")
  return raw
}

/** Format nomor 62xxx untuk tampilan admin. */
export function formatWhatsAppPhoneDisplay(phone?: string): string {
  const digits = String(phone || "").replace(/\D/g, "")
  if (!digits) return ""
  if (digits.startsWith("62") && digits.length >= 10) {
    return `+${digits.slice(0, 2)} ${digits.slice(2, 5)}-${digits.slice(5, 9)}-${digits.slice(9)}`.replace(/-+$/, "")
  }
  return digits.startsWith("0") ? digits : `+${digits}`
}

/** Label percakapan: nama WA + nomor jika ada. */
export function discussionContactLabel(row: {
  user_name?: string
  guest_contact_value?: string
  guest_contact_method?: string
}): string {
  const name = String(row.user_name || "").trim()
  const phone = formatWhatsAppPhoneDisplay(resolveDiscussionWhatsAppPhone(row))
  if (name && phone && !name.replace(/\D/g, "").includes(phone.replace(/\D/g, "").slice(-8))) {
    return `${name} · ${phone}`
  }
  if (name) return name
  if (phone) return phone
  return "Tamu (kontak tidak lengkap)"
}
