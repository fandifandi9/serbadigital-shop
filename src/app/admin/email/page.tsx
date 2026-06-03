"use client"

import { useEffect, useState } from "react"
import { pb } from "@/lib/pocketbase"
import {
  Mail,
  Send,
  CheckCircle,
  XCircle,
  Clock,
  RefreshCw,
  Megaphone,
  AlertTriangle,
} from "lucide-react"

interface QueueItem {
  id: string
  to: string
  subject: string
  template: string
  status: string
  priority: string
  attempts: number
  last_error: string
  created: string
  sent_at: string
}

interface EmailStats {
  total: number
  pending: number
  sent: number
  failed: number
}

const STATUS_BADGE: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-700",
  processing: "bg-blue-100 text-blue-700",
  sent: "bg-green-100 text-green-700",
  failed: "bg-red-100 text-red-700",
  cancelled: "bg-gray-100 text-gray-500",
}

const STATUS_LABEL: Record<string, string> = {
  pending: "Menunggu",
  processing: "Diproses",
  sent: "Terkirim",
  failed: "Gagal",
  cancelled: "Dibatalkan",
}

export default function AdminEmailPage() {
  const [queue, setQueue] = useState<QueueItem[]>([])
  const [stats, setStats] = useState<EmailStats>({ total: 0, pending: 0, sent: 0, failed: 0 })
  const [loading, setLoading] = useState(true)
  const [processing, setProcessing] = useState(false)
  const [filter, setFilter] = useState<string>("all")

  // Test email state
  const [testEmail, setTestEmail] = useState("")
  const [testTemplate, setTestTemplate] = useState("verify-email")
  const [testSending, setTestSending] = useState(false)

  const loadData = async () => {
    setLoading(true)
    try {
      const filterStr = filter === "all" ? "" : `status = "${filter}"`
      const result = await pb.collection("email_queue").getList<QueueItem>(1, 50, {
        filter: filterStr,
        sort: "-created",
      })
      setQueue(result.items)

      // Calculate stats
      const allItems = await pb.collection("email_queue").getList<QueueItem>(1, 1, {
        filter: "",
        fields: "id",
      })
      const pendingItems = await pb.collection("email_queue").getList<QueueItem>(1, 1, {
        filter: 'status = "pending"',
        fields: "id",
      })
      const sentItems = await pb.collection("email_queue").getList<QueueItem>(1, 1, {
        filter: 'status = "sent"',
        fields: "id",
      })
      const failedItems = await pb.collection("email_queue").getList<QueueItem>(1, 1, {
        filter: 'status = "failed"',
        fields: "id",
      })

      setStats({
        total: allItems.totalItems,
        pending: pendingItems.totalItems,
        sent: sentItems.totalItems,
        failed: failedItems.totalItems,
      })
    } catch {
      // Collection might not exist yet
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [filter])

  const handleProcessQueue = async () => {
    setProcessing(true)
    try {
      const res = await fetch("/api/cron/email-queue", { method: "POST" })
      const data = await res.json()
      alert(`Queue diproses: ${data.processed} email, ${data.succeeded} berhasil, ${data.failed} gagal`)
      await loadData()
    } catch {
      alert("Gagal memproses queue")
    } finally {
      setProcessing(false)
    }
  }

  const handleSendTestEmail = async () => {
    if (!testEmail.trim()) {
      alert("Masukkan email tujuan")
      return
    }
    setTestSending(true)
    try {
      const res = await fetch("/api/email/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: testEmail.trim(), template: testTemplate }),
      })
      const data = await res.json()
      if (data.success) {
        alert(`Email tes "${testTemplate}" berhasil dikirim ke ${testEmail}`)
      } else {
        alert(`Gagal: ${data.error || "Unknown error"}`)
      }
    } catch {
      alert("Gagal mengirim email tes")
    } finally {
      setTestSending(false)
    }
  }

  const formatDate = (d: string) => {
    if (!d) return "-"
    return new Date(d).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Email Dashboard</h1>
          <p className="mt-1 text-sm text-gray-500">Kelola email transaksional dan marketing</p>
        </div>
        <button
          onClick={handleProcessQueue}
          disabled={processing}
          className="flex items-center gap-2 rounded-lg bg-gray-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-black disabled:opacity-60"
        >
          <RefreshCw size={16} className={processing ? "animate-spin" : ""} />
          {processing ? "Memproses..." : "Proses Queue"}
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-blue-50 p-2.5">
              <Mail size={20} className="text-blue-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{stats.total}</p>
              <p className="text-xs text-gray-500">Total Email</p>
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-yellow-50 p-2.5">
              <Clock size={20} className="text-yellow-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{stats.pending}</p>
              <p className="text-xs text-gray-500">Menunggu</p>
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-green-50 p-2.5">
              <CheckCircle size={20} className="text-green-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{stats.sent}</p>
              <p className="text-xs text-gray-500">Terkirim</p>
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-red-50 p-2.5">
              <XCircle size={20} className="text-red-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{stats.failed}</p>
              <p className="text-xs text-gray-500">Gagal</p>
            </div>
          </div>
        </div>
      </div>

      {/* Test Email */}
      <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
        <h2 className="mb-3 flex items-center gap-2 font-semibold text-gray-900">
          <Send size={18} /> Kirim Email Tes
        </h2>
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1">
            <label className="mb-1 block text-xs font-medium text-gray-500">Email Tujuan</label>
            <input
              type="email"
              value={testEmail}
              onChange={(e) => setTestEmail(e.target.value)}
              placeholder="test@email.com"
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
            />
          </div>
          <div className="w-48">
            <label className="mb-1 block text-xs font-medium text-gray-500">Template</label>
            <select
              value={testTemplate}
              onChange={(e) => setTestTemplate(e.target.value)}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
            >
              <option value="verify-email">Verifikasi Email</option>
              <option value="forgot-password">Reset Password</option>
              <option value="welcome">Welcome</option>
              <option value="order-confirmation">Konfirmasi Pesanan</option>
              <option value="payment-received">Pembayaran Diterima</option>
              <option value="order-shipped">Pesanan Dikirim</option>
              <option value="order-delivered">Pesanan Sampai</option>
              <option value="payment-reminder">Pengingat Pembayaran</option>
              <option value="promo-campaign">Promo Campaign</option>
              <option value="voucher-email">Voucher</option>
              <option value="abandoned-cart">Abandoned Cart</option>
              <option value="newsletter">Newsletter</option>
            </select>
          </div>
          <button
            onClick={handleSendTestEmail}
            disabled={testSending}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
          >
            {testSending ? (
              <RefreshCw size={14} className="animate-spin" />
            ) : (
              <Send size={14} />
            )}
            {testSending ? "Mengirim..." : "Kirim Tes"}
          </button>
        </div>
      </div>

      {/* Queue Table */}
      <div className="rounded-xl border border-gray-100 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
          <h2 className="flex items-center gap-2 font-semibold text-gray-900">
            <Megaphone size={18} /> Email Queue
          </h2>
          <div className="flex gap-1">
            {["all", "pending", "sent", "failed"].map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  filter === f
                    ? "bg-gray-900 text-white"
                    : "text-gray-500 hover:bg-gray-100"
                }`}
              >
                {f === "all" ? "Semua" : STATUS_LABEL[f] || f}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-gray-400">Memuat...</div>
        ) : queue.length === 0 ? (
          <div className="p-10 text-center">
            <Mail size={40} className="mx-auto mb-3 text-gray-200" />
            <p className="text-sm text-gray-400">Belum ada email di queue</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 text-left text-xs font-medium uppercase text-gray-400">
                  <th className="px-5 py-3">Ke</th>
                  <th className="px-5 py-3">Subject</th>
                  <th className="px-5 py-3">Template</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Prioritas</th>
                  <th className="px-5 py-3">Dibuat</th>
                  <th className="px-5 py-3">Error</th>
                </tr>
              </thead>
              <tbody>
                {queue.map((item) => (
                  <tr key={item.id} className="border-b border-gray-50 hover:bg-gray-50/50">
                    <td className="px-5 py-3 font-medium text-gray-900">{item.to}</td>
                    <td className="max-w-[200px] truncate px-5 py-3 text-gray-600">{item.subject}</td>
                    <td className="px-5 py-3">
                      <span className="rounded bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">
                        {item.template}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <span className={`rounded px-2 py-0.5 text-xs font-medium ${STATUS_BADGE[item.status] || ""}`}>
                        {STATUS_LABEL[item.status] || item.status}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-xs text-gray-500">{item.priority}</td>
                    <td className="px-5 py-3 text-xs text-gray-400">{formatDate(item.created)}</td>
                    <td className="max-w-[150px] truncate px-5 py-3">
                      {item.last_error ? (
                        <span className="flex items-center gap-1 text-xs text-red-500" title={item.last_error}>
                          <AlertTriangle size={12} /> {item.last_error}
                        </span>
                      ) : (
                        <span className="text-xs text-gray-300">-</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
