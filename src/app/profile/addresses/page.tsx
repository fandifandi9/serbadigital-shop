"use client"

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react"
import { pb } from "@/lib/pocketbase"
import { useApp } from "@/context/AppContext"
import { Home, Building2, Plus, Pencil, Trash2 } from "lucide-react"
import { normalizeAddressText } from "@/lib/addressText"
import UserAddressFormFields from "@/components/address/UserAddressFormFields"
import {
  addressFormToRecordPayload,
  addressRecordToForm,
  emptyAddressForm,
  type UserAddressFormState,
} from "@/lib/userAddressForm"
import { USER_ADDRESSES_COLLECTION } from "@/lib/userAddresses"

type UserAddress = {
  id: string
  user_id: string
  label?: string
  recipient_name?: string
  phone?: string
  full_address?: string
  city?: string
  province?: string
  postal_code?: string
  email?: string
  notes?: string
  is_default?: boolean
  created?: string
}

const iconForLabel = (label?: string) => {
  const l = (label || "").toLowerCase()
  if (l.includes("kantor") || l.includes("office")) return Building2
  return Home
}

const emptyForm = (email: string): UserAddressFormState => emptyAddressForm(email)

export default function ProfileAddressesPage() {
  const { storefrontUser: user } = useApp()

  const [items, setItems] = useState<UserAddress[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [openForm, setOpenForm] = useState(false)
  const [editing, setEditing] = useState<UserAddress | null>(null)

  const [form, setForm] = useState<UserAddressFormState>(() => emptyForm(user?.email || ""))

  useEffect(() => {
    setForm((prev) => ({ ...prev, email: user?.email || "" }))
  }, [user?.email])

  const load = async () => {
    if (!user?.id) {
      setItems([])
      setLoading(false)
      return
    }

    setLoading(true)
    try {
      const res = await pb.collection(USER_ADDRESSES_COLLECTION).getFullList<UserAddress>({
        filter: `user_id = "${user.id}"`,
        sort: "-is_default,-created",
      })
      setItems(res || [])
    } catch (err) {
      console.error("LOAD ADDRESSES ERROR:", err)
      setItems([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])

  const count = items.length

  const startCreate = () => {
    setEditing(null)
    setForm(emptyForm(user?.email || ""))
    setOpenForm(true)
  }

  const startEdit = (addr: UserAddress) => {
    setEditing(addr)
    setForm(addressRecordToForm(addr, user?.email || ""))
    setOpenForm(true)
  }

  const handleChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target
    if (type === "checkbox") {
      const checked = (e.target as HTMLInputElement).checked
      setForm((p) => ({ ...p, [name]: checked }))
      return
    }
    setForm((p) => ({ ...p, [name]: value }))
  }

  const ensureSingleDefault = async (makeDefault: boolean) => {
    if (!makeDefault) return
    // unset other defaults
    const defaults = items.filter((x) => x.is_default)
    for (const d of defaults) {
      if (editing && d.id === editing.id) continue
      try {
        await pb.collection(USER_ADDRESSES_COLLECTION).update(d.id, { is_default: false })
      } catch (err) {
        console.warn("UNSET DEFAULT FAILED:", err)
      }
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!user?.id) return
    if (saving) return

    setSaving(true)
    try {
      await ensureSingleDefault(form.is_default)

      const payload = addressFormToRecordPayload(user.id, form)

      if (editing) {
        await pb.collection(USER_ADDRESSES_COLLECTION).update(editing.id, payload)
      } else {
        await pb.collection(USER_ADDRESSES_COLLECTION).create(payload)
      }

      setOpenForm(false)
      setEditing(null)
      setForm(emptyForm(user.email || ""))
      await load()
    } catch (err) {
      console.error("SAVE ADDRESS ERROR:", err)
      alert("Gagal menyimpan alamat")
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm("Hapus alamat ini?") ) return
    try {
      await pb.collection(USER_ADDRESSES_COLLECTION).delete(id)
      await load()
    } catch (err) {
      console.error("DELETE ADDRESS ERROR:", err)
      alert("Gagal menghapus alamat")
    }
  }

  const setDefault = async (addr: UserAddress) => {
    try {
      await ensureSingleDefault(true)
      await pb.collection(USER_ADDRESSES_COLLECTION).update(addr.id, { is_default: true })
      await load()
    } catch (err) {
      console.error("SET DEFAULT ERROR:", err)
      alert("Gagal set alamat utama")
    }
  }

  return (
    <div>
      <div className="border-b border-gray-100 px-8 py-7">
        <div className="flex items-start justify-between gap-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Alamat Saya</h1>
            <p className="mt-1 text-sm text-gray-500">{count} alamat tersimpan</p>
          </div>
          <button
            type="button"
            onClick={startCreate}
            className="inline-flex items-center gap-2 rounded-2xl bg-gray-900 px-5 py-3 text-sm font-semibold text-white hover:bg-black"
          >
            <Plus className="h-4 w-4" />
            Tambah Alamat
          </button>
        </div>
      </div>

      <div className="px-8 py-8">
        {loading ? (
          <div className="text-sm text-gray-500">Memuat alamat...</div>
        ) : items.length === 0 ? (
          <div className="rounded-3xl border border-gray-100 bg-gray-50 p-10 text-center text-gray-500">
            Belum ada alamat.
            <div className="mt-6">
              <button
                type="button"
                onClick={startCreate}
                className="inline-flex rounded-2xl bg-gray-900 px-6 py-3 text-sm font-semibold text-white hover:bg-black"
              >
                Tambah alamat pertama
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {items.map((addr) => {
              const Icon = iconForLabel(addr.label)
              return (
                <div key={addr.id} className="flex items-start justify-between gap-4 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
                  <div className="flex gap-4">
                    <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-gray-50">
                      <Icon className="h-5 w-5 text-gray-600" />
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-3">
                        <div className="text-base font-bold text-gray-900">{addr.label || "Alamat"}</div>
                        {addr.is_default && (
                          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">Utama</span>
                        )}
                      </div>

                      <div className="mt-2 text-sm text-gray-700">
                        <div className="font-semibold">{addr.recipient_name || user?.name}</div>
                        <div className="text-gray-500">{addr.phone || "-"}</div>
                      </div>

                      <div className="mt-2 text-sm text-gray-500">
                        {addr.full_address || "-"}
                        {addr.city ? `, ${addr.city}` : ""}
                        {addr.province ? `, ${addr.province}` : ""}
                        {addr.postal_code ? ` ${addr.postal_code}` : ""}
                      </div>

                      {!addr.is_default && (
                        <button
                          type="button"
                          onClick={() => void setDefault(addr)}
                          className="mt-4 text-sm font-semibold text-gray-700 underline hover:text-gray-900"
                        >
                          Jadikan alamat utama
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => startEdit(addr)}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                      aria-label="Edit"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(addr.id)}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-gray-200 bg-white text-rose-600 hover:bg-rose-50"
                      aria-label="Delete"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* Form modal */}
        {openForm && (
          <div className="fixed inset-0 z-[9999] flex items-end justify-center bg-black/40 p-4 sm:items-center">
            <div className="w-full max-w-2xl rounded-3xl bg-white shadow-xl">
              <div className="border-b border-gray-100 px-6 py-5">
                <div className="text-lg font-bold">{editing ? "Edit Alamat" : "Tambah Alamat"}</div>
                <div className="text-sm text-gray-500">Isi alamat untuk pengiriman</div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4 p-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block">
                    <div className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-400">Label</div>
                    <input name="label" value={form.label} onChange={handleChange} className="mt-2 h-12 w-full rounded-2xl border border-gray-200 px-4 text-sm" />
                  </label>

                  <label className="block">
                    <div className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-400">Nama Penerima</div>
                    <input name="recipient_name" value={form.recipient_name} onChange={handleChange} className="mt-2 h-12 w-full rounded-2xl border border-gray-200 px-4 text-sm" />
                  </label>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block">
                    <div className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-400">No HP</div>
                    <input name="phone" value={form.phone} onChange={handleChange} className="mt-2 h-12 w-full rounded-2xl border border-gray-200 px-4 text-sm" />
                  </label>

                  <label className="block">
                    <div className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-400">Email</div>
                    <input name="email" value={form.email} onChange={handleChange} className="mt-2 h-12 w-full rounded-2xl border border-gray-200 px-4 text-sm" />
                  </label>
                </div>

                <label className="block">
                  <div className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-400">Alamat Lengkap</div>
                  <textarea name="full_address" value={form.full_address} onChange={handleChange} className="mt-2 min-h-24 w-full rounded-2xl border border-gray-200 px-4 py-3 text-sm" />
                </label>

                <div className="grid gap-4 sm:grid-cols-3">
                  <label className="block">
                    <div className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-400">Kota</div>
                    <input name="city" value={form.city} onChange={handleChange} className="mt-2 h-12 w-full rounded-2xl border border-gray-200 px-4 text-sm" />
                  </label>
                  <label className="block">
                    <div className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-400">Provinsi</div>
                    <input name="province" value={form.province} onChange={handleChange} className="mt-2 h-12 w-full rounded-2xl border border-gray-200 px-4 text-sm" />
                  </label>
                  <label className="block">
                    <div className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-400">Kode Pos</div>
                    <input name="postal_code" value={form.postal_code} onChange={handleChange} className="mt-2 h-12 w-full rounded-2xl border border-gray-200 px-4 text-sm" />
                  </label>
                </div>

                <label className="block">
                  <div className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-400">Catatan</div>
                  <textarea name="notes" value={form.notes} onChange={handleChange} className="mt-2 min-h-20 w-full rounded-2xl border border-gray-200 px-4 py-3 text-sm" />
                </label>

                <label className="flex items-center gap-3 text-sm font-semibold text-gray-700">
                  <input type="checkbox" name="is_default" checked={form.is_default} onChange={handleChange} />
                  Jadikan alamat utama
                </label>

                <div className="mt-2 flex flex-wrap justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setOpenForm(false)
                      setEditing(null)
                    }}
                    className="rounded-2xl border border-gray-200 bg-white px-5 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                  >
                    Batal
                  </button>

                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-2xl bg-gray-900 px-6 py-3 text-sm font-semibold text-white hover:bg-black disabled:opacity-60"
                  >
                    {saving ? "Menyimpan..." : "Simpan"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
