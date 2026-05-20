/** Memuat Snap.js dan membuka popup pembayaran Midtrans (hanya di browser). */

type SnapCallbacks = {
  onSuccess?: () => void
  onPending?: () => void
  onError?: () => void
  onClose?: () => void
}

declare global {
  interface Window {
    snap?: {
      pay: (token: string, opts: SnapCallbacks) => void
    }
  }
}

export async function loadMidtransSnapScript(clientKey: string, snapJsUrl: string): Promise<void> {
  if (typeof window === "undefined") return

  const id = "midtrans-snap-js"
  document.getElementById(id)?.remove()
  delete window.snap

  await new Promise<void>((resolve, reject) => {
    const s = document.createElement("script")
    s.id = id
    s.src = snapJsUrl
    s.async = true
    s.setAttribute("data-client-key", clientKey)
    s.onload = () => resolve()
    s.onerror = () => reject(new Error("Gagal memuat script pembayaran Midtrans"))
    document.body.appendChild(s)
  })
}

export async function payWithMidtransSnap(token: string): Promise<void> {
  if (!window.snap?.pay) {
    throw new Error("Midtrans Snap tidak tersedia")
  }
  await new Promise<void>((resolve) => {
    window.snap!.pay(token, {
      onSuccess: () => resolve(),
      onPending: () => resolve(),
      onError: () => resolve(),
      onClose: () => resolve(),
    })
  })
}
