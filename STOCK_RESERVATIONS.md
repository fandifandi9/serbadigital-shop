# Reservasi stok — setup PocketBase (copy-paste)

Aplikasi Next.js membuat/mengubah reservasi lewat **akun superuser** (`POCKETBASE_ADMIN_*` di env).  
Koleksi ini **tidak** boleh diakses customer lewat SDK browser — API Rules mengunci akses publik.

---

## 1) Buat koleksi baru

1. Buka PocketBase Admin → **Collections** → **New collection**
2. **Name:** `stock_reservations` (huruf kecil, underscore — harus persis)
3. **Type:** Base

---

## 2) Field (tambah satu per satu)

| Name | Type | Pengaturan di PB |
|------|------|------------------|
| `order_id` | **Plain text** | Required ✓ |
| `product_id` | **Plain text** | Required ✓ |
| `variant_id` | **Plain text** | Required ✗ (boleh kosong untuk produk tanpa varian) |
| `quantity` | **Number** | Required ✓, Min **1**, Max (kosongkan atau 999999) |
| `expires_at` | **Date** | Required ✓ |
| `status` | **Select** | Required ✓, Values **persis** (lihat bawah) |

### Nilai Select `status` (copy ke PB)

Tambahkan **3 values** (satu per baris di PocketBase):

```
active
released
consumed
```

**Default value:** `active`

---

## 3) API Rules — paste per baris

Buka koleksi `stock_reservations` → tab **API Rules**.

Semua operasi dari toko/customer **dilarang**. Hanya role `admin` di koleksi `users` (jika login PB sebagai admin toko) + **superuser** server yang boleh.

### List / Search rule

```
@request.auth.id != "" && @request.auth.role = "admin"
```

### View rule

```
@request.auth.id != "" && @request.auth.role = "admin"
```

### Create rule

```
@request.auth.id != "" && @request.auth.role = "admin"
```

### Update rule

```
@request.auth.id != "" && @request.auth.role = "admin"
```

### Delete rule

```
@request.auth.id != "" && @request.auth.role = "admin"
```

> **Catatan:** Checkout memakai **superuser** (`_superusers`) dari env server — superuser **tidak terikat** rules ini. Rules di atas mencegah customer/reseller memanipulasi reservasi lewat browser.

### Alternatif (kunci total — hanya superuser)

Jika Anda ingin **hanya** server (superuser) yang boleh sentuh data, isi **semua** rule dengan:

```
false
```

Atau di PocketBase versi terbaru: kosongkan / nonaktifkan akses guest — pastikan tidak ada rule `""` yang membuka akses publik.

---

## 4) Field opsional di koleksi `orders`

Buka koleksi **orders** → Add field:

| Name | Type | Required |
|------|------|----------|
| `reservation_expires_at` | **Date** | Tidak |

Tidak perlu ubah API Rules `orders` yang sudah ada. Field ini hanya info kapan reservasi habis.

---

## 5) Env server (VPS / `.env.local`)

Sudah ada:

```
POCKETBASE_ADMIN_EMAIL=...
POCKETBASE_ADMIN_PASSWORD=...
NEXT_PUBLIC_POCKETBASE_URL=https://pb.serbadigitalid.com
```

Cron melepas reservasi kedaluwarsa (pilih salah satu secret):

```
STOCK_CRON_SECRET=string-rahasia-panjang
```

atau pakai yang sudah ada:

```
AFFILIATE_CRON_SECRET=...
```

---

## 6) Cron di VPS (setelah deploy)

Setiap 15–60 menit:

```bash
curl -X POST "https://serbadigitalid.com/api/cron/release-stock-reservations" \
  -H "Authorization: Bearer ISI_STOCK_CRON_SECRET_ATAU_AFFILIATE_CRON_SECRET"
```

---

## 7) Cek apakah sudah jalan

1. Restart `npm run dev` setelah koleksi dibuat.
2. Checkout 1 produk (belum bayar).
3. Di PB → `stock_reservations` harus muncul 1 baris: `status = active`, `expires_at` ≈ +24 jam.
4. Buka keranjang / produk lain — stok tersedia = fisik − qty reservasi.

Jika koleksi belum ada, app tetap jalan (stok = fisik saja) dan checkout **tidak** error — hanya reservasi yang nonaktif.

---

## Alur bisnis (ringkas)

| Kejadian | `stock_reservations` | Stok fisik di produk/varian |
|----------|----------------------|-----------------------------|
| Checkout sukses | `active` (+24 jam) | Belum berkurang |
| User lain lihat toko | Hitung: fisik − sum(active) | Sama |
| 24 jam belum bayar (cron) | `released` | Sama |
| Admin: pesanan **completed** | `consumed` | **Berkurang** (`stock_applied`) |
| Reservasi gagal saat checkout | Pesanan `cancelled` | Sama |

---

## Contoh skenario

- Stok fisik varian = **50**
- User A checkout **47** (belum bayar) → reservasi 47 → **tersedia untuk B = 3**
- User B minta **5** → ditolak / maks **3**
- Setelah A dibatalkan atau cron 24 jam → reservasi A `released` → tersedia lagi **50** (selama belum completed)
