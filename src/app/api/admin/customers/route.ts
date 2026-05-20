import { NextResponse } from "next/server"
import { verifyAdminBearer } from "@/lib/adminApiAuth"
import {
  buildCustomerStatsMap,
  buildRecentOrdersByUser,
  enrichCustomerList,
  mergeCustomersWithStats,
  type AdminCustomerOrderRow,
  type AdminCustomerUser,
  type UserAddressHint,
} from "@/lib/adminCustomers"
import { USER_ADDRESSES_COLLECTION } from "@/lib/userAddresses"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"

export const runtime = "nodejs"

export async function GET(req: Request) {
  try {
    const isAdmin = await verifyAdminBearer(req)
    if (!isAdmin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const pb = createServerPocketBase()
    const ok = await ensurePocketBaseAdmin(pb)
    if (!ok) {
      return NextResponse.json(
        { error: "PocketBase admin tidak dikonfigurasi (POCKETBASE_ADMIN_EMAIL / PASSWORD)" },
        { status: 500 },
      )
    }

    const [users, orders, addresses] = await Promise.all([
      pb.collection("users").getFullList<AdminCustomerUser>({
        sort: "-created",
      }),
      pb.collection("orders").getFullList<AdminCustomerOrderRow>({
        sort: "-created",
        fields:
          "id,user_id,order_number,name,email,phone,total,grand_total,status,payment_status,created",
      }),
      pb
        .collection(USER_ADDRESSES_COLLECTION)
        .getFullList<UserAddressHint>({
          sort: "-is_default,-created",
          fields: "user_id,recipient_name,phone,email,city,is_default",
        })
        .catch(() => [] as UserAddressHint[]),
    ])

    const storefront = (users || []).filter((u) => String(u.role || "").toLowerCase() !== "admin")
    const enriched = enrichCustomerList(storefront, orders || [], addresses || [])
    const statsMap = buildCustomerStatsMap(orders || [])
    const customers = mergeCustomersWithStats(enriched, statsMap)
    const ordersByUser = buildRecentOrdersByUser(orders || [])

    return NextResponse.json({ customers, ordersByUser })
  } catch (err) {
    console.error("ADMIN CUSTOMERS API:", err)
    return NextResponse.json({ error: "Gagal memuat data pelanggan" }, { status: 500 })
  }
}
