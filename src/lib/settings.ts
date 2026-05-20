import PocketBase from "pocketbase"

const pb = new PocketBase("http://127.0.0.1:8090")

export const getPaymentMode = async (): Promise<"manual" | "gateway"> => {
  try {
    const settings = await pb
      .collection("settings")
      .getOne("dzww8nc3fs1irs4")

    console.log("SETTINGS:", settings) // optional debug

    return settings.payment_mode === "gateway" ? "gateway" : "manual"
  } catch (err) {
    console.log("⚠️ fallback ke manual:", err)
    return "manual"
  }
}