import { NextResponse } from "next/server"
import { getAuthenticatedUserId } from "@/lib/apiSecurity"
import { verifyAdminBearer } from "@/lib/adminApiAuth"
import { escapePbString } from "@/lib/categories"
import { generatePDFInvoice } from "@/lib/pdfGenerator"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"

export const runtime = "nodejs"

const POCKETBASE_ORDER_ID_REGEX = /^[a-z0-9]{15}$/i
const ORDER_NUMBER_REGEX = /^INV-\d{4}-\d+$/i

const resolveInvoiceNumber = (order: { order_number?: string; created?: string; unique_code?: number; id?: string }) => {
  const primary = String(order?.order_number || "").trim()
  if (primary) return primary

  const year = new Date(order?.created || Date.now()).getFullYear()
  const uniqueCode = Number(order?.unique_code || 0)
  if (uniqueCode > 0) {
    return `INV-${year}-${String(uniqueCode).padStart(6, "0")}`
  }

  return String(order?.id || "-")
}

async function loadOrderByIdOrNumber(pb: ReturnType<typeof createServerPocketBase>, orderId: string) {
  try {
    return await pb.collection("orders").getOne(orderId, { expand: "expedition" })
  } catch (error: unknown) {
    const status = (error as { status?: number })?.status
    if (status !== 404) throw error
    if (!ORDER_NUMBER_REGEX.test(orderId)) return null
    const escaped = escapePbString(orderId)
    return pb
      .collection("orders")
      .getFirstListItem(`order_number = "${escaped}"`, { expand: "expedition" })
      .catch(() => null)
  }
}

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const authHeader = req.headers.get("authorization")
    const userId = await getAuthenticatedUserId(authHeader)
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const isAdmin = await verifyAdminBearer(req)

    const resolvedParams = await params
    const orderId = resolvedParams?.id?.trim()
    if (!orderId) {
      return NextResponse.json({ error: "ID tidak ditemukan" }, { status: 400 })
    }

    if (!POCKETBASE_ORDER_ID_REGEX.test(orderId) && !ORDER_NUMBER_REGEX.test(orderId)) {
      return NextResponse.json({ error: "Format ID tidak valid" }, { status: 400 })
    }

    const pb = createServerPocketBase()
    const adminOk = await ensurePocketBaseAdmin(pb)
    if (!adminOk) {
      return NextResponse.json({ error: "Server tidak dikonfigurasi" }, { status: 500 })
    }

    const order = await loadOrderByIdOrNumber(pb, orderId)
    if (!order) {
      return NextResponse.json({ error: "Order tidak ditemukan" }, { status: 404 })
    }

    const ownerId = String((order as { user_id?: string }).user_id || "").trim()
    if (!isAdmin && ownerId !== userId) {
      return NextResponse.json({ error: "Akses ditolak" }, { status: 403 })
    }

    const url = new URL(req.url)
    const forceDownload = url.searchParams.get("download") === "1"

    const settings = await pb.collection("settings").getFirstListItem("id != ''").catch(() => null)

    const pdfBuffer = await generatePDFInvoice({
      ...order,
      __store_settings: settings || undefined,
    })

    return new Response(new Uint8Array(pdfBuffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${forceDownload ? "attachment" : "inline"}; filename=invoice-${resolveInvoiceNumber(
          order as { order_number?: string; created?: string; unique_code?: number; id?: string },
        )}.pdf`,
        "Cache-Control": "private, no-store",
      },
    })
  } catch (error: unknown) {
    console.error("INVOICE ERROR:", error)
    const message =
      error instanceof Error
        ? error.message
        : typeof error === "object" && error && "message" in error
          ? String((error as { message?: unknown }).message || "")
          : "Gagal generate invoice"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
