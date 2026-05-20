"use client"

import { useEffect, useMemo, useState, type ChangeEvent } from "react"
import { useApp } from "@/context/AppContext"
import { pb } from "@/lib/pocketbase"
import { KeyRound, Pencil } from "lucide-react"

type FormState = {
  name: string
  email: string
  phone: string
}

export default function ProfileAccountPage() {
  const { storefrontUser: user } = useApp()
  const [saving, setSaving] = useState(false)

  const initial: FormState = useMemo(
    () => ({
      name: user?.name || "",
      email: user?.email || "",
      phone: (user as unknown as { phone?: string })?.phone || "",
    }),
    [user]
  )

  const [form, setForm] = useState<FormState>(initial)

  useEffect(() => {
    setForm(initial)
  }, [initial])

  if (!user) return null

  const onChange = (e: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setForm((p) => ({ ...p, [name]: value }))
  }

  const handleSave = async () => {
    if (saving) return

    setSaving(true)
    try {
      await pb.collection("users").update(user.id, {
        name: form.name,
        email: form.email,
        phone: form.phone,
      })

      window.dispatchEvent(
        new CustomEvent("toast", {
          detail: { message: "Profil berhasil disimpan" },
        })
      )
    } catch (err) {
      console.error("UPDATE PROFILE ERROR:", err)
      alert("Gagal menyimpan profil")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <div className="border-b border-gray-100 px-8 py-7">
        <div className="flex items-start justify-between gap-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Informasi Akun</h1>
            <p className="mt-1 text-sm text-gray-500">Kelola data pribadi kamu</p>
          </div>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-2xl bg-gray-900 px-5 py-3 text-sm font-semibold text-white hover:bg-black disabled:opacity-60"
          >
            <Pencil className="h-4 w-4" />
            {saving ? "Menyimpan..." : "Simpan"}
          </button>
        </div>
      </div>

      <div className="px-8 py-8">
        <div className="space-y-6">
          <div className="rounded-3xl border border-gray-100 bg-white p-6">
            <div className="grid gap-6 sm:grid-cols-2">
              <label className="block">
                <div className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-400">Nama Lengkap</div>
                <input
                  name="name"
                  value={form.name}
                  onChange={onChange}
                  className="mt-2 h-12 w-full rounded-2xl border border-gray-200 px-4 text-sm outline-none focus:border-gray-400"
                />
              </label>

              <label className="block">
                <div className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-400">Nomor HP</div>
                <input
                  name="phone"
                  value={form.phone}
                  onChange={onChange}
                  className="mt-2 h-12 w-full rounded-2xl border border-gray-200 px-4 text-sm outline-none focus:border-gray-400"
                />
              </label>
            </div>

            <label className="mt-6 block">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-400">Email</div>
              <input
                name="email"
                value={form.email}
                onChange={onChange}
                className="mt-2 h-12 w-full rounded-2xl border border-gray-200 px-4 text-sm outline-none focus:border-gray-400"
              />
            </label>
          </div>

          <div className="rounded-3xl border border-gray-100 bg-white p-6">
            <div className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-400">Keamanan Akun</div>
            <div className="mt-4 grid gap-3">
              <button
                type="button"
                disabled
                title="Soon"
                className="flex w-full items-center justify-between rounded-2xl border border-gray-200 bg-white px-5 py-4 text-sm font-semibold text-gray-700 opacity-60"
              >
                <span className="inline-flex items-center gap-3">
                  <KeyRound className="h-5 w-5 text-gray-500" />
                  Ubah Password
                </span>
                <span className="text-gray-400">›</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
