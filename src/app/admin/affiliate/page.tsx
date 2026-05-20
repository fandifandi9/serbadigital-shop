"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { pb } from "@/lib/pocketbase"
import AffiliateManagementPanel from "@/components/admin/AffiliateManagementPanel"
import AffiliateLedgerPanel from "@/components/admin/AffiliateLedgerPanel"
import AffiliateProductCommissionPanel from "@/components/admin/AffiliateProductCommissionPanel"
import {
  AFFILIATE_COLLECTIONS,
  type AffiliateApplication,
  type AffiliateCommissionRule,
  type AffiliatePayoutTerms,
  type AffiliateProfile,
} from "@/lib/affiliate"

type Tab = "management" | "commissions" | "ledger" | "terms"

type ProductLite = {
  id: string
  name_id?: string
  name_en?: string
  price?: number
  image?: string[]
}

const emptyTerms = {
  title: "Syarat & ketentuan pencairan komisi",
  content: "",
  min_payout: 100000,
  payout_cycle: "monthly",
  hold_days: 14,
  is_current: true,
}

function getPbError(err: unknown) {
  const e = err as { message?: string; data?: Record<string, { message?: string }> }
  const detail = Object.entries(e?.data || {})
    .map(([k, v]) => `${k}: ${v?.message}`)
    .join(" | ")
  return [e?.message, detail].filter(Boolean).join(" — ") || "Error"
}

export default function AdminAffiliatePage() {
  const [tab, setTab] = useState<Tab>("management")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const [applications, setApplications] = useState<AffiliateApplication[]>([])
  const [profiles, setProfiles] = useState<AffiliateProfile[]>([])
  const [rules, setRules] = useState<AffiliateCommissionRule[]>([])
  const [terms, setTerms] = useState<AffiliatePayoutTerms | null>(null)
  const [products, setProducts] = useState<ProductLite[]>([])

  const [termsForm, setTermsForm] = useState(emptyTerms)
  const [saving, setSaving] = useState(false)

  const loadAll = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const [apps, profs, rls, prods] = await Promise.all([
        pb.collection(AFFILIATE_COLLECTIONS.applications).getFullList<AffiliateApplication>({
          sort: "-created",
          expand: "user",
        }),
        pb.collection(AFFILIATE_COLLECTIONS.profiles).getFullList<AffiliateProfile>({
          expand: "user",
          sort: "-approved_at",
        }),
        pb.collection(AFFILIATE_COLLECTIONS.rules).getFullList<AffiliateCommissionRule>({
          expand: "product",
          sort: "-updated",
        }),
        pb.collection("products").getFullList<ProductLite>({
          filter: "is_active = true",
          sort: "name_id",
        }),
      ])
      setApplications(apps)
      setProfiles(profs)
      setRules(rls)
      setProducts(prods)

      const termsList = await pb
        .collection(AFFILIATE_COLLECTIONS.payoutTerms)
        .getList<AffiliatePayoutTerms>(1, 1, { filter: "is_current = true", sort: "-version" })
      const current = termsList.items[0] ?? null
      setTerms(current)
      if (current) {
        setTermsForm({
          title: current.title || emptyTerms.title,
          content: current.content || "",
          min_payout: Number(current.min_payout) || 100000,
          payout_cycle: current.payout_cycle || "monthly",
          hold_days: Number(current.hold_days) || 14,
          is_current: true,
        })
      }
    } catch (err) {
      setError(getPbError(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  const pendingApps = useMemo(
    () => applications.filter((a) => a.status === "pending"),
    [applications]
  )

  const savePayoutTerms = async () => {
    setSaving(true)
    try {
      if (terms?.id) {
        await pb.collection(AFFILIATE_COLLECTIONS.payoutTerms).update(terms.id, { is_current: false })
      }
      const nextVersion = (terms?.version ?? 0) + 1
      await pb.collection(AFFILIATE_COLLECTIONS.payoutTerms).create({
        ...termsForm,
        version: nextVersion,
        is_current: true,
      })
      await pb.collection(AFFILIATE_COLLECTIONS.profiles).getFullList().then(async (list) => {
        for (const p of list) {
          await pb.collection(AFFILIATE_COLLECTIONS.profiles).update(p.id, {
            payout_terms_status: "pending",
            payout_terms_version: nextVersion,
          })
        }
      })
      await loadAll()
      alert("Syarat pencairan diperbarui. Affiliate harus menyetujui ulang.")
    } catch (err) {
      alert(getPbError(err))
    } finally {
      setSaving(false)
    }
  }

  const tabs: { id: Tab; label: string }[] = [
    {
      id: "management",
      label:
        pendingApps.length > 0
          ? `Manajemen Affiliate (${pendingApps.length} baru)`
          : "Manajemen Affiliate",
    },
    { id: "commissions", label: "Publikasi & komisi produk" },
    { id: "ledger", label: "Ledger & pencairan" },
    { id: "terms", label: "Syarat pencairan" },
  ]

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white px-6 py-5 shadow-sm">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500">Kemitraan</p>
        <h1 className="mt-1 text-2xl font-semibold text-slate-900">Program Affiliate</h1>
        <p className="mt-1 text-sm text-slate-500">
          Setujui pendaftar, publikasikan produk aktif ke program affiliate (komisi), dan tentukan syarat pencairan.
          Affiliate sendiri yang memilih produk mana yang ingin dipromosikan.
        </p>
      </div>

      {error ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p className="font-semibold">Koleksi PocketBase belum siap</p>
          <p className="mt-1">{error}</p>
          <p className="mt-2 text-xs text-amber-800">
            Buat koleksi: affiliate_applications, affiliate_profiles, affiliate_commission_rules,
            affiliate_product_picks, affiliate_payout_terms. Field rekening: bank_name, bank_account_number,
            bank_account_holder (lihat src/lib/affiliate.ts).
          </p>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-xl px-4 py-2 text-sm font-medium transition ${
              tab === t.id ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? <p className="text-sm text-slate-500">Memuat...</p> : null}

      {!loading && tab === "management" ? (
        <AffiliateManagementPanel
          applications={applications}
          profiles={profiles}
          terms={terms}
          saving={saving}
          setSaving={setSaving}
          onReload={loadAll}
        />
      ) : null}

      {!loading && tab === "commissions" ? (
        <AffiliateProductCommissionPanel
          products={products}
          rules={rules}
          saving={saving}
          setSaving={setSaving}
          onReload={loadAll}
        />
      ) : null}

      {!loading && tab === "ledger" ? <AffiliateLedgerPanel onError={setError} /> : null}

      {!loading && tab === "terms" ? (
        <div className="max-w-2xl rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-slate-900">Syarat pencairan dana</h2>
          <p className="mt-1 text-sm text-slate-500">
            Affiliate wajib menyetujui sebelum bisa mengambil komisi. Perubahan memicu persetujuan ulang.
          </p>
          {terms ? (
            <p className="mt-2 text-xs text-slate-400">Versi aktif: v{terms.version}</p>
          ) : null}
          <div className="mt-4 space-y-3">
            <input
              value={termsForm.title}
              onChange={(e) => setTermsForm((f) => ({ ...f, title: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              placeholder="Judul"
            />
            <textarea
              rows={8}
              value={termsForm.content}
              onChange={(e) => setTermsForm((f) => ({ ...f, content: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              placeholder="Isi syarat (HTML/teks)..."
            />
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-600">Min. pencairan (Rp)</label>
                <input
                  type="number"
                  value={termsForm.min_payout}
                  onChange={(e) => setTermsForm((f) => ({ ...f, min_payout: Number(e.target.value) || 0 }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Siklus</label>
                <select
                  value={termsForm.payout_cycle}
                  onChange={(e) => setTermsForm((f) => ({ ...f, payout_cycle: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="weekly">Mingguan</option>
                  <option value="biweekly">2 minggu</option>
                  <option value="monthly">Bulanan</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Hold (hari)</label>
                <input
                  type="number"
                  value={termsForm.hold_days}
                  onChange={(e) => setTermsForm((f) => ({ ...f, hold_days: Number(e.target.value) || 0 }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={() => void savePayoutTerms()}
              className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              Simpan & terbitkan versi baru
            </button>
          </div>
        </div>
      ) : null}

    </div>
  )
}
