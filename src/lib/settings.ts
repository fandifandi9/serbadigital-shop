import PocketBase from "pocketbase"
import { PB_URL_SERVER } from "@/lib/pocketbaseServer"

const pb = new PocketBase(PB_URL_SERVER)

export const getPaymentMode = async (): Promise<"manual" | "gateway"> => {
  try {
    const settings = await pb
      .collection("settings")
      .getOne("dzww8nc3fs1irs4")

    return settings.payment_mode === "gateway" ? "gateway" : "manual"
  } catch (err) {
    if (process.env.NODE_ENV === "development") {
      console.warn("getPaymentMode fallback ke manual:", err)
    }
    return "manual"
  }
}