# Deploy Production Checklist

Checklist ini untuk go-live aman dan cepat untuk project `serbadigital`.

## 1) Pre-Deploy (Wajib)

- [ ] Pastikan branch/commit yang mau deploy sudah final.
- [ ] Jalankan lokal:
  - [ ] `npm install`
  - [ ] `npm run build` (harus sukses)
- [ ] Pastikan tidak ada secret di source code / git.
- [ ] Siapkan backup PocketBase (db + files) sebelum deploy.

## 2) Environment Variables

Gunakan `.env.production.example` sebagai acuan, lalu isi di platform deploy (Vercel/Render/VM), **jangan commit secret**.

- [ ] `NEXT_PUBLIC_APP_URL` = domain production (contoh `https://serbadigitalid.com`) — **wajib saat Docker/build**, agar `sitemap.xml` dan `robots.txt` tidak memuat `localhost:3000`
- [ ] Setelah deploy, cek `https://serbadigitalid.com/sitemap.xml` dan `https://serbadigitalid.com/robots.txt` (harus menunjuk domain production)
- [ ] `NEXT_PUBLIC_POCKETBASE_URL` = URL PocketBase production (contoh `https://pb.serbadigitalid.com`)
- [ ] `POCKETBASE_URL` dan `PB_URL_SERVER` — isi sama dengan URL PB production agar lokal & VPS identik
- [ ] `POCKETBASE_ADMIN_EMAIL`
- [ ] `POCKETBASE_ADMIN_PASSWORD`

Validasi cepat:
- [ ] Login admin berhasil.
- [ ] Halaman produk bisa ambil data dari PocketBase production.

**Dev lokal mengarah ke PB VPS:** salin `.env.local.example` → `.env.local`, isi domain production. Di PocketBase Admin → Settings → **Allowed Origins**, tambahkan `http://localhost:3000` (dan port dev lain jika dipakai). Restart `npm run dev` setelah mengubah env.

## Reservasi stok (24 jam)

- Buat koleksi PocketBase `stock_reservations` — panduan: [STOCK_RESERVATIONS.md](./STOCK_RESERVATIONS.md).
- Cron VPS: `POST /api/cron/release-stock-reservations` dengan `Authorization: Bearer` (`STOCK_CRON_SECRET` atau `AFFILIATE_CRON_SECRET`).
- Checkout otomatis reservasi stok; lepas setelah 24 jam tanpa bayar atau saat pesanan dibatalkan.

## 3) PocketBase Production Readiness

- [ ] Collection & field schema sudah sinkron dengan aplikasi:
  - [ ] `products`, `product_variants`, `orders`, `settings`, `reviews`, dst.
  - [ ] Field penting: `listing_status`, `preorder_eta_id`, `preorder_eta_en`, `specs_json`, `label`, dll.
- [ ] Rules akses collection sudah benar (least privilege).
- [ ] Koleksi `orders` — **List/View rule** wajib: `@request.auth.id != "" && (@request.auth.role = "admin" || user_id = @request.auth.id)` (lihat `src/lib/pocketbaseCollectionRules.ts`). Tanpa ini, riwayat pesanan bisa tercampur antar akun.
- [ ] Koleksi `orders` — field alamat pengiriman: `address`, `city`, plus opsional `province` & `postal_code` (Text) agar admin & label pengiriman menampilkan kota/provinsi/kode pos terpisah.
- [ ] Footer label thermal: field file `shipping_label_footer` di **`settings`** (sudah dipakai admin). Opsional: koleksi **`stores`** dengan field sama — jika ada, gambar footer diambil dari sana dulu.
- [ ] Koleksi **`shipping_rates`** — field `service` (Select) harus memuat: `same_day`, `next_day`, `reguler`, `ekonomi` (nilai persis, underscore). Untuk satu kota (mis. Jakarta) buat **empat baris** tarif per kg, satu per layanan.
- [ ] Akun superuser digunakan hanya untuk server route.
- [ ] Storage file aktif dan cukup (gambar produk, bukti bayar, invoice, dll).

## 4) Payment Gateway

Project ini membaca konfigurasi gateway dari collection `settings` di PocketBase.

- [ ] `payment_mode` di settings sesuai (`gateway` jika pakai Midtrans/DOKU).
- [ ] `gateway_provider` benar (`midtrans` / `doku`).
- [ ] Key gateway di settings terisi benar (sandbox/prod sesuai).
- [ ] URL notifikasi gateway sudah diarahkan ke production:
  - [ ] Midtrans: `/api/payment/midtrans/notification`
  - [ ] DOKU: `/api/payment/doku/notification`
- [ ] Tes 1 transaksi sukses end-to-end sampai order `paid`.

## 5) Build & Deploy

- [ ] Deploy dengan Node runtime yang kompatibel dengan Next 16.
- [ ] Pastikan build log sukses tanpa error.
- [ ] Pastikan route API aktif:
  - [ ] `/api/chat`
  - [ ] `/api/payment/*`
  - [ ] `/api/invoice/[id]`
  - [ ] `/api/orders/[id]/payment-proof`

## 6) Post-Deploy Smoke Test (Wajib)

- [ ] Homepage / katalog produk tampil normal.
- [ ] Detail produk:
  - [ ] Gallery next/prev + popup zoom jalan.
  - [ ] Status ketersediaan tampil benar (termasuk PO/estimasi).
- [ ] Cart -> Checkout -> Order sukses.
- [ ] Payment gateway callback mengubah status order.
- [ ] Admin panel:
  - [ ] Login admin sukses.
  - [ ] CRUD produk/category sukses.
  - [ ] Upload gambar sukses (auto convert WebP).
- [ ] Invoice PDF bisa diakses.
- [ ] Chat user ke admin masuk.

## 7) Security & Stability Quick Checks

- [ ] Response header keamanan aktif (`CSP`, `HSTS`, `X-Frame-Options`, dll).
- [ ] Rate limit endpoint sensitif berfungsi (tidak spam bebas).
- [ ] Tidak ada error 500 berulang di log setelah traffic awal.
- [ ] Monitoring dasar aktif (log aplikasi + uptime check).

## 8) Rollback Plan (Harus Siap)

- [ ] Simpan artifact/commit versi stabil sebelumnya.
- [ ] Siapkan langkah rollback 1 klik / 1 perintah di platform deploy.
- [ ] Backup PocketBase sebelum rilis sudah diverifikasi restore-able.

## 9) Go-Live Signoff

- [ ] Owner approve hasil smoke test.
- [ ] Tim admin confirm operasional (order masuk, update status, notifikasi).
- [ ] Status: **Production Ready**.

