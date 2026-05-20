"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { pb } from "@/lib/pocketbase"
import { notifyStoreIdentityChanged } from "@/lib/storeIdentity";

const LOGO_MAX_BYTES = 5 * 1024 * 1024

function formatPocketBaseError(err: unknown): string {
  if (err && typeof err === "object") {
    const o = err as {
      message?: string
      data?: { data?: Record<string, unknown> }
      response?: { data?: { data?: Record<string, unknown> } }
    }
    const nested = o.data?.data ?? o.response?.data?.data
    if (nested && typeof nested === "object") {
      const lines: string[] = []
      for (const [k, v] of Object.entries(nested)) {
        if (v && typeof v === "object" && v !== null && "message" in v) {
          lines.push(`${k}: ${String((v as { message?: string }).message ?? "")}`)
        } else if (v !== undefined) {
          lines.push(`${k}: ${typeof v === "string" ? v : JSON.stringify(v)}`)
        }
      }
      if (lines.length) return lines.join("\n")
    }
    if (typeof o.message === "string" && o.message.trim()) return o.message.trim()
  }
  if (err instanceof Error && err.message) return err.message
  return "Tidak dapat menyimpan. Periksa ukuran/format gambar, field wajib di PocketBase, dan API Rules koleksi settings (admin)."
}

export default function AdminSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState("");
  const [labelFooterFile, setLabelFooterFile] = useState<File | null>(null);
  const [labelFooterPreview, setLabelFooterPreview] = useState("");

  const [settingsId, setSettingsId] = useState("");

  const [form, setForm] = useState({
    payment_mode: "manual",
    bank_name: "",
    account_number: "",
    account_holder: "",
    store_name: "",
    store_address: "",
    store_phone: "",
    store_email: "",
    social_instagram: "",
    social_facebook: "",
    social_tiktok: "",
    social_youtube: "",
    social_whatsapp: "",
  });

  // ================= LOAD =================
  const loadSettings = async () => {
    try {
      const res = await pb.collection("settings").getFullList();

      if (res.length > 0) {
        const s = res[0];

        setSettingsId(s.id);
        setForm({
          payment_mode: s.payment_mode || "manual",
          bank_name: s.bank_name || "",
          account_number: s.account_number || "",
          account_holder: s.account_holder || "",
          store_name: s.store_name || "",
          store_address: s.store_address || "",
          store_phone: s.store_phone || "",
          store_email: s.store_email || "",
          social_instagram: s.social_instagram || "",
          social_facebook: s.social_facebook || "",
          social_tiktok: s.social_tiktok || "",
          social_youtube: s.social_youtube || "",
          social_whatsapp: s.social_whatsapp || "",
        });
        if (s.store_logo) {
          setLogoPreview(pb.files.getURL(s, s.store_logo));
        }
        if (s.shipping_label_footer) {
          setLabelFooterPreview(pb.files.getURL(s, s.shipping_label_footer));
        }
      }
    } catch (err) {
      console.error("LOAD SETTINGS ERROR:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  // ================= CHANGE =================
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      alert("Pilih file gambar (JPG, PNG, WebP, dll.)");
      e.target.value = "";
      return;
    }
    if (file.size > LOGO_MAX_BYTES) {
      alert(
        `Ukuran logo maksimal 5 MB (sesuai batas umum PocketBase). File Anda ≈ ${(file.size / (1024 * 1024)).toFixed(1)} MB.`
      );
      e.target.value = "";
      return;
    }
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
  };

  const handleLabelFooterChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      alert("Pilih file gambar (JPG, PNG, WebP, dll.)");
      e.target.value = "";
      return;
    }
    if (file.size > LOGO_MAX_BYTES) {
      alert(`Ukuran gambar maksimal 5 MB. File Anda ≈ ${(file.size / (1024 * 1024)).toFixed(1)} MB.`);
      e.target.value = "";
      return;
    }
    setLabelFooterFile(file);
    setLabelFooterPreview(URL.createObjectURL(file));
  };

  // ================= SAVE =================
  const handleSave = async () => {
    if (saving) return;

    // 🔒 VALIDASI
    if (form.payment_mode === "manual") {
      if (!form.bank_name) return alert("Nama bank wajib diisi");
      if (!form.account_number) return alert("Nomor rekening wajib diisi");
      if (!form.account_holder) return alert("Nama pemilik wajib diisi");
    }

    setSaving(true);

    try {
      /** Plain object + File: PocketBase SDK meng-serialisasi ke multipart dengan benar (FormData manual sering gagal 400). */
      const body: Record<string, unknown> = { ...form }
      if (logoFile) {
        body.store_logo = logoFile
      }
      if (labelFooterFile) {
        body.shipping_label_footer = labelFooterFile
      }

      if (settingsId) {
        await pb.collection("settings").update(settingsId, body);
      } else {
        const created = await pb.collection("settings").create(body);
        setSettingsId(created.id);
      }

      setLogoFile(null);
      setLabelFooterFile(null);
      await loadSettings();
      notifyStoreIdentityChanged();

      alert("Pengaturan berhasil disimpan");
    } catch (err) {
      console.error("SAVE ERROR:", err);
      alert(`Gagal menyimpan.\n\n${formatPocketBaseError(err)}`);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="p-10">Loading...</div>;

  return (
    <div className="space-y-8 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold">Profil Toko (Penjual)</h1>
        <p className="text-sm text-gray-500 mt-1">
          Data ini dipakai untuk identitas navbar dan informasi footer.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="md:col-span-2">
          <p className="font-semibold mb-1">Logo Toko</p>
          <p className="mb-2 text-xs text-gray-500">
            Dipakai di navbar, ikon tab browser, admin, affiliate, dan halaman toko. Format JPG/PNG/WebP, maks. 5 MB. Setelah pilih file,
            klik <span className="font-medium text-gray-700">Simpan Pengaturan</span> di bawah.
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <div className="h-16 w-16 overflow-hidden rounded-xl border bg-gray-50">
              {logoPreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logoPreview} alt="Logo toko" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-xs text-gray-400">
                  No logo
                </div>
              )}
            </div>
            <input type="file" accept="image/*" onChange={handleLogoChange} aria-label="Unggah logo toko" />
          </div>
        </div>

        <div className="md:col-span-2 rounded-xl border border-dashed border-gray-300 bg-gray-50/80 p-4">
          <p className="font-semibold mb-1">Desain bawah label pengiriman</p>
          <p className="mb-3 text-xs text-gray-600">
            Gambar untuk bagian bawah stiker (ukuran disarankan <b>100 mm × 75 mm</b>, mis. peringatan FRAGILE / unboxing).
            Dicetak di bawah alamat pengiriman pada lembar label 95×145 mm.{" "}
            <Link href="/admin/settings/shipping-label" className="font-medium text-gray-800 underline">
              Halaman khusus label →
            </Link>
          </p>
          <div className="flex flex-wrap items-start gap-4">
            <div
              className="flex h-[75px] w-[100px] shrink-0 items-center justify-center overflow-hidden rounded border bg-white"
              style={{ aspectRatio: "100/75" }}
            >
              {labelFooterPreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={labelFooterPreview} alt="Desain label" className="h-full w-full object-contain" />
              ) : (
                <span className="px-1 text-center text-[10px] text-gray-400">100×75mm</span>
              )}
            </div>
            <input
              type="file"
              accept="image/*"
              onChange={handleLabelFooterChange}
              aria-label="Unggah desain bawah label"
            />
          </div>
        </div>

        <input
          name="store_name"
          placeholder="Nama toko"
          className="w-full border p-3 rounded-lg"
          value={form.store_name}
          onChange={handleChange}
        />
        <input
          name="store_phone"
          placeholder="Nomor telepon"
          className="w-full border p-3 rounded-lg"
          value={form.store_phone}
          onChange={handleChange}
        />
        <input
          name="store_email"
          placeholder="Email toko"
          className="w-full border p-3 rounded-lg md:col-span-2"
          value={form.store_email}
          onChange={handleChange}
        />
        <textarea
          name="store_address"
          placeholder="Alamat lengkap toko"
          className="w-full border p-3 rounded-lg md:col-span-2"
          rows={3}
          value={form.store_address}
          onChange={handleChange}
        />
      </div>

      <div className="space-y-4">
        <p className="font-semibold">Sosial Media</p>
        <div className="grid gap-4 md:grid-cols-2">
          <input
            name="social_instagram"
            placeholder="Instagram URL"
            className="w-full border p-3 rounded-lg"
            value={form.social_instagram}
            onChange={handleChange}
          />
          <input
            name="social_facebook"
            placeholder="Facebook URL"
            className="w-full border p-3 rounded-lg"
            value={form.social_facebook}
            onChange={handleChange}
          />
          <input
            name="social_tiktok"
            placeholder="TikTok URL"
            className="w-full border p-3 rounded-lg"
            value={form.social_tiktok}
            onChange={handleChange}
          />
          <input
            name="social_youtube"
            placeholder="YouTube URL"
            className="w-full border p-3 rounded-lg"
            value={form.social_youtube}
            onChange={handleChange}
          />
          <input
            name="social_whatsapp"
            placeholder="WhatsApp (contoh: 62812xxxx)"
            className="w-full border p-3 rounded-lg md:col-span-2"
            value={form.social_whatsapp}
            onChange={handleChange}
          />
        </div>
      </div>

      <h2 className="text-2xl font-bold pt-2">Pengaturan Pembayaran</h2>
      <p className="text-sm text-gray-600">
        Untuk <b>Payment Gateway</b> (Midtrans: Server Key, Client Key, webhook), gunakan halaman khusus:{" "}
        <Link href="/admin/settings/payment" className="font-semibold text-gray-900 underline underline-offset-2 hover:no-underline">
          Pengaturan pembayaran gateway →
        </Link>
      </p>

      {/* MODE */}
      <div>
        <p className="font-semibold mb-2">Metode Pembayaran</p>

        <div className="space-y-2">
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="payment_mode"
              value="manual"
              checked={form.payment_mode === "manual"}
              onChange={handleChange}
            />
            Transfer Manual
          </label>

          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="payment_mode"
              value="gateway"
              checked={form.payment_mode === "gateway"}
              onChange={handleChange}
            />
            Payment Gateway
          </label>
        </div>
        {form.payment_mode === "gateway" ? (
          <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
            Mode gateway aktif di sini, tetapi <b>kunci Midtrans</b> diisi di{" "}
            <Link href="/admin/settings/payment" className="font-semibold underline">
              Admin → Pengaturan pembayaran gateway
            </Link>
            .
          </div>
        ) : null}
      </div>

      {/* MANUAL FORM */}
      {form.payment_mode === "manual" && (
        <div className="space-y-4">

          <input
            name="bank_name"
            placeholder="Nama Bank"
            className="w-full border p-3 rounded-lg"
            value={form.bank_name}
            onChange={handleChange}
          />

          <input
            name="account_number"
            placeholder="Nomor Rekening"
            className="w-full border p-3 rounded-lg"
            value={form.account_number}
            onChange={handleChange}
          />

          <input
            name="account_holder"
            placeholder="Nama Pemilik"
            className="w-full border p-3 rounded-lg"
            value={form.account_holder}
            onChange={handleChange}
          />

        </div>
      )}

      {/* SAVE */}
      <button
        onClick={handleSave}
        disabled={saving}
        className="bg-black text-white px-6 py-3 rounded-lg"
      >
        {saving ? "Menyimpan..." : "Simpan Pengaturan"}
      </button>

    </div>
  );
}