"use client"

import { useEffect, useState } from "react"
import { X } from "lucide-react"
import { pb } from "@/lib/pocketbase"
import AffiliateApplyForm, {
  type AffiliateApplyFormValues,
} from "@/components/affiliate/AffiliateApplyForm"

type UserRow = { id: string; name?: string; email?: string }

type Props = {
  open: boolean
  onClose: () => void
  onCreated: () => void | Promise<void>
}

export default function CreateAffiliateApplicationModal({ open, onClose, onCreated }: Props) {
  const [users, setUsers] = useState<UserRow[]>([])
  const [userId, setUserId] = useState("")
  const [autoApprove, setAutoApprove] = useState(false)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!open) return
    void pb
      .collection("users")
      .getFullList<UserRow>({ sort: "name", fields: "id,name,email" })
      .then(setUsers)
      .catch(() => setUsers([]))
  }, [open])

  if (!open) return null

  const selected = users.find((u) => u.id === userId)

  const submit = async (values: AffiliateApplyFormValues) => {
    if (!userId) {
      alert("Pilih akun pengguna terlebih dahulu.")
      return
    }
    setLoading(true)
    try {
      const res = await fetch("/api/admin/affiliate/applications", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${pb.authStore.token}`,
        },
        body: JSON.stringify({ userId, values, autoApprove }),
      })
      const data = (await res.json()) as { error?: string }
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan")
      await onCreated()
      onClose()
      alert(autoApprove ? "Pengajuan dibuat dan disetujui." : "Pengajuan affiliate berhasil dibuat.")
    } catch (err) {
      alert((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4 sm:p-8">
      <div className="relative w-full max-w-3xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 z-10 rounded-lg bg-white/90 p-2 text-gray-600 shadow hover:text-gray-900"
          aria-label="Tutup"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">Buat pengajuan affiliate manual</h2>
          <p className="mt-1 text-sm text-slate-500">
            Isi formulir untuk pengguna yang sudah punya akun. Admin dapat langsung menyetujui.
          </p>
          <label className="mt-4 flex cursor-pointer items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={autoApprove}
              onChange={(e) => setAutoApprove(e.target.checked)}
              className="h-4 w-4 rounded"
            />
            Setujui langsung (buat profil affiliate + kode referral)
          </label>
        </div>

        <AffiliateApplyForm
          showUserSelect
          users={users}
          selectedUserId={userId}
          onUserChange={setUserId}
          emailReadOnly={false}
          initial={{
            email: selected?.email || "",
            fullName: selected?.name || "",
            agreeTerms: true,
          }}
          loading={loading}
          submitLabel={autoApprove ? "Buat & setujui" : "Simpan pengajuan"}
          onSubmit={submit}
        />
      </div>
    </div>
  )
}
