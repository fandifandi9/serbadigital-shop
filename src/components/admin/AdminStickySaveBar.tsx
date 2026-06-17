"use client"

import { Loader2, Save } from "lucide-react"

export default function AdminStickySaveBar({
  onSave,
  saving,
  label = "Simpan Perubahan",
  savingLabel = "Menyimpan...",
  hint = "Simpan perubahan sebelum keluar halaman.",
}: {
  onSave: () => void
  saving: boolean
  label?: string
  savingLabel?: string
  hint?: string
}) {
  return (
    <>
      <div className="h-20 shrink-0" aria-hidden />
      <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 px-4 py-3 shadow-[0_-6px_24px_rgba(15,23,42,0.08)] backdrop-blur-sm lg:left-64">
        <div className="mx-auto flex max-w-4xl items-center justify-end gap-3 sm:justify-between">
          <p className="hidden text-sm text-slate-500 sm:block">{hint}</p>
          <button
            type="button"
            onClick={onSave}
            disabled={saving}
            className="inline-flex min-w-[200px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            {saving ? savingLabel : label}
          </button>
        </div>
      </div>
    </>
  )
}
