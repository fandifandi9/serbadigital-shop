import type PocketBase from "pocketbase"

/** Sinkronkan rating_avg & rating_count di produk (wajib pakai client admin / superuser). */
export async function syncProductRatingCache(pb: PocketBase, productId: string): Promise<void> {
  const pid = String(productId || "").trim()
  if (!pid) return

  const visible = await pb.collection("reviews").getFullList<{ rating?: number }>({
    filter: `product_id = "${pid}" && is_visible = true`,
    fields: "rating",
  })

  const count = visible.length
  const avg =
    count > 0
      ? visible.reduce((acc, item) => acc + Math.max(0, Number(item.rating) || 0), 0) / count
      : 0

  await pb.collection("products").update(pid, {
    rating_avg: Number(avg.toFixed(2)),
    rating_count: count,
  })
}
