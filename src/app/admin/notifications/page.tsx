"use client"

import { useState } from "react"
import { pb } from "@/lib/pocketbase"
import { createUserNotification } from "@/lib/notifications"

type UserRow = { id: string; name?: string; email?: string }

export default function AdminNotificationsPage() {
  const [title, setTitle] = useState("")
  const [message, setMessage] = useState("")
  const [type, setType] = useState<"info" | "voucher" | "order" | "shipping">("info")
  const [target, setTarget] = useState<"all" | "single">("all")
  const [userId, setUserId] = useState("")
  const [sending, setSending] = useState(false)

  const handleSend = async () => {
    if (!title.trim() || !message.trim()) return alert("Judul dan isi wajib diisi")
    if (target === "single" && !userId.trim()) return alert("User ID wajib diisi untuk target per user")

    setSending(true)
    try {
      if (target === "single") {
        await createUserNotification({
          user_id: userId.trim(),
          title: title.trim(),
          message: message.trim(),
          type,
        })
      } else {
        const users = await pb.collection("users").getFullList<UserRow>({
          fields: "id,name,email",
        })
        for (const u of users || []) {
          await createUserNotification({
            user_id: u.id,
            title: title.trim(),
            message: message.trim(),
            type,
          })
        }
      }

      alert("Notifikasi berhasil dikirim")
      setTitle("")
      setMessage("")
      setUserId("")
      setType("info")
      setTarget("all")
    } catch (err) {
      console.error("SEND NOTIFICATION ERROR:", err)
      alert("Gagal kirim notifikasi")
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Kirim Notifikasi</h1>
        <p className="text-sm text-slate-500">Untuk informasi admin, voucher, dan update lain.</p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <p className="mb-2 text-sm font-semibold text-slate-700">Target</p>
            <div className="flex gap-4 text-sm">
              <label className="inline-flex items-center gap-2">
                <input type="radio" checked={target === "all"} onChange={() => setTarget("all")} />
                Semua user
              </label>
              <label className="inline-flex items-center gap-2">
                <input type="radio" checked={target === "single"} onChange={() => setTarget("single")} />
                User tertentu
              </label>
            </div>
          </div>

          <div>
            <p className="mb-2 text-sm font-semibold text-slate-700">Jenis</p>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as "info" | "voucher" | "order" | "shipping")}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-slate-400"
            >
              <option value="info">Info</option>
              <option value="voucher">Voucher</option>
              <option value="order">Order</option>
              <option value="shipping">Shipping</option>
            </select>
          </div>
        </div>

        {target === "single" ? (
          <input
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            placeholder="User ID tujuan"
            className="mt-4 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-slate-400"
          />
        ) : null}

        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Judul notifikasi"
          className="mt-4 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-slate-400"
        />
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Isi notifikasi"
          rows={4}
          className="mt-4 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-slate-400"
        />

        <button
          type="button"
          onClick={() => void handleSend()}
          disabled={sending}
          className="mt-4 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-70"
        >
          {sending ? "Mengirim..." : "Kirim Notifikasi"}
        </button>
      </div>
    </div>
  )
}

