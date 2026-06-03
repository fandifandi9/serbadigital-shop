import { NextResponse } from "next/server"
import { B2B_COLLECTIONS } from "@/lib/b2b"
import { detectPartnerConflict, conflictMessage } from "@/lib/b2bMutualExclusion"
import { b2bSessionErrorResponse, resolveB2bApiSession } from "@/lib/b2bApiAuth"
import { notifyAdminActivity } from "@/lib/adminActivity"

export const runtime = "nodejs"

export async function POST(req: Request) {
  try {
    const resolved = await resolveB2bApiSession(req)
    if (!resolved.ok) {
      return b2bSessionErrorResponse(resolved)
    }

    const { userId, adminPb } = resolved.session
    const body = await req.json()
    const company_name = String(body.company_name || "").trim()
    const phone = String(body.phone || "").trim()

    if (!company_name || !phone) {
      return NextResponse.json({ error: "Nama perusahaan dan telepon wajib diisi" }, { status: 400 })
    }

    const conflict = await detectPartnerConflict(adminPb, userId)
    if (conflict) {
      return NextResponse.json({ error: conflictMessage(conflict, "ID") }, { status: 409 })
    }

    let pending
    try {
      pending = await adminPb
        .collection(B2B_COLLECTIONS.applications)
        .getList(1, 1, { filter: `user = "${userId}" && status = "pending"` })
    } catch (err) {
      const status = (err as { status?: number })?.status
      if (status === 404) {
        return NextResponse.json(
          {
            error:
              "Koleksi B2B belum disetup. Admin: buka /admin/b2b lalu klik «Setup koleksi B2B».",
          },
          { status: 503 },
        )
      }
      throw err
    }

    if (pending.items.length > 0) {
      return NextResponse.json({ error: "Anda sudah memiliki pengajuan yang menunggu review" }, { status: 409 })
    }

    const activeProfile = await adminPb
      .collection(B2B_COLLECTIONS.profiles)
      .getList(1, 1, { filter: `user = "${userId}" && status = "active"` })
      .catch(() => ({ items: [] }))

    if (activeProfile.items.length > 0) {
      return NextResponse.json({ error: "Anda sudah terdaftar sebagai mitra B2B" }, { status: 409 })
    }

    const created = await adminPb.collection(B2B_COLLECTIONS.applications).create({
      user: userId,
      company_name,
      phone,
      city: String(body.city || "").trim(),
      address: String(body.address || "").trim(),
      business_type: String(body.business_type || "").trim(),
      npwp: String(body.npwp || "").trim(),
      ktp_number: String(body.ktp_number || "").trim(),
      status: "pending",
    })

    void notifyAdminActivity({
      type: "info",
      title: "Pengajuan Mitra B2B baru",
      message: `${company_name} — ${phone}`,
      link: "/admin/b2b",
      ref_id: created.id,
    })

    return NextResponse.json({ ok: true, id: created.id })
  } catch (err) {
    console.error("[B2B Apply]", err)
    return NextResponse.json({ error: "Internal error" }, { status: 500 })
  }
}
