"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { pb } from "@/lib/pocketbase"
import { ArrowLeft, Printer } from "lucide-react"

const IMAGE_MAX_BYTES = 5 * 1024 * 1024

function formatPocketBaseError(err: unknown): string {
  if (err && typeof err === "object") {
    const o = err as {
      message?: string
      data?: { data?: Record<string, unknown> }
    }
    const nested = o.data?.data
    if (nested && typeof nested === "object") {
      const lines: string[] = []
      for (const [k, v] of Object.entries(nested)) {
        if (v && typeof v === "object" && v !== null && "message" in v) {
          lines.push(`${k}: ${String((v as { message?: string }).message ?? "")}`)
        }
      }
      if (lines.length) return lines.join("\n")
    }
    if (typeof o.message === "string" && o.message.trim()) return o.message.trim()
  }
  if (err instanceof Error && err.message) return err.message
  return "Gagal menyimpan. Pastikan field shipping_label_footer (File) ada di koleksi settings."
}

export default function AdminShippingLabelSettingsPage() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [settingsId, setSettingsId] = useState("")
  const [labelFooterFile, setLabelFooterFile] = useState<File | null>(null)
  const [labelFooterPreview, setLabelFooterPreview] = useState("")

  const loadSettings = async () => {
    try {
      const res = await pb.collection("settings").getFullList({ sort: "-updated", perPage: 1 })
      const s = res?.[0]
      if (!s) return
      setSettingsId(s.id)
      if (s.shipping_label_footer) {
        setLabelFooterPreview(pb.files.getURL(s, s.shipping_label_footer))
      }
    } catch (err) {
      console.error("LOAD LABEL SETTINGS:", err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadSettings()
  }, [])

  const handleLabelFooterChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith("image/")) {
      alert("Pilih file gambar (JPG, PNG, WebP, dll.)")
      e.target.value = ""
      return
    }
    if (file.size > IMAGE_MAX_BYTES) {
      alert(`Ukuran gambar maksimal 5 MB. File Anda ≈ ${(file.size / (1024 * 1024)).toFixed(1)} MB.`)
      e.target.value = ""
      return
    }
    setLabelFooterFile(file)
    setLabelFooterPreview(URL.createObjectURL(file))
  }

  const handleSave = async () => {
    if (saving) return
    if (!labelFooterFile) {
      alert("Pilih gambar desain label terlebih dahulu.")
      return
    }

    setSaving(true)
    try {
      const body = { shipping_label_footer: labelFooterFile }
      if (settingsId) {
        await pb.collection("settings").update(settingsId, body)
      } else {
        const created = await pb.collection("settings").create(body)
        setSettingsId(created.id)
      }
      setLabelFooterFile(null)
      await loadSettings()
      alert("Desain label berhasil disimpan.")
    } catch (err) {
      console.error("SAVE LABEL FOOTER:", err)
      alert(`Gagal menyimpan.\n\n${formatPocketBaseError(err)}`)
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <div className="p-10 text-sm text-gray-500">Memuat pengaturan label...</div>
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link
        href="/admin"
        className="inline-flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900"
      >
        <ArrowLeft size={16} />
        Kembali ke dashboard
      </Link>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 inline-flex rounded-xl bg-slate-100 p-2 text-slate-700">
          <Printer size={20} />
        </div>
        <h1 className="text-2xl font-bold text-slate-900">Desain label pengiriman</h1>
        <p className="mt-2 text-sm text-slate-600 leading-relaxed">
          Gambar ini dicetak di <b>bagian bawah</b> stiker pada lembar label <b>95×145 mm</b> (proporsi bawah disesuaikan di template cetak).
          Cocok untuk logo toko, peringatan FRAGILE, atau panduan unboxing.
        </p>
        <p className="mt-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          PocketBase: tambahkan field <b>shipping_label_footer</b> (tipe File) pada koleksi <b>settings</b> jika belum ada.
        </p>
      </div>

      <div className="rounded-2xl border border-dashed border-gray-300 bg-gray-50/80 p-6">
        <p className="font-semibold mb-1">Unggah desain (100 × 75 mm)</p>
        <p className="mb-4 text-xs text-gray-600">
          Format PNG/JPG/WebP, maks. 5 MB. Rasio disarankan 4:3 agar tidak terpotong saat cetak.
        </p>
        <div className="flex flex-wrap items-start gap-6">
          <div
            className="flex h-[112px] w-[150px] shrink-0 items-center justify-center overflow-hidden rounded-lg border-2 border-slate-300 bg-white shadow-inner"
            style={{ aspectRatio: "100/75" }}
          >
            {labelFooterPreview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={labelFooterPreview} alt="Preview desain label" className="h-full w-full object-contain" />
            ) : (
              <span className="px-2 text-center text-xs text-gray-400">Belum ada desain</span>
            )}
          </div>
          <div className="space-y-3">
            <input
              type="file"
              accept="image/*"
              onChange={handleLabelFooterChange}
              aria-label="Unggah desain bawah label"
            />
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving || !labelFooterFile}
              className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {saving ? "Menyimpan..." : "Simpan desain label"}
            </button>
          </div>
        </div>
      </div>

      <p className="text-sm text-gray-500">
        Pengaturan toko lainnya:{" "}
        <Link href="/admin/settings" className="font-medium text-slate-800 underline underline-offset-2">
          Profil toko →
        </Link>
      </p>
    </div>
  )
}
