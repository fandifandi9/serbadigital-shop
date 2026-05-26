# WhatsApp Bridge — Diskusi Admin

## Konsep

| Pihak | Cara kerja |
|--------|------------|
| **Pelanggan** | Chat lewat **aplikasi WhatsApp** di HP mereka (tombol hijau di web membuka WA dengan pesan awal). |
| **Admin** | Balas di **Admin → Diskusi**; pesan dikirim via bridge ke nomor pelanggan. |
| **Admin (HP)** | Tetap bisa baca/balas di **aplikasi WhatsApp** yang sama (scan QR = perangkat tertaut). |

Chat web di navbar **dihapus**. Inbox admin tetap memakai koleksi PocketBase `product_discussions`.

## Deploy bridge (Evolution API)

### Di PC dev (WSL Ubuntu — tanpa Docker Desktop)

Lihat panduan lengkap: **`docs/WSL_DEVELOPMENT.md`**

```bash
docker compose -f docker-compose.dev.yml up -d
```

Atau hanya WhatsApp bridge (Postgres + Redis + Evolution):

```bash
cp evolution.env.example .env
docker compose -f docker-compose.whatsapp.yml up -d
```

Manager QR: http://127.0.0.1:8080/manager — troubleshooting: `docs/EVOLUTION_API.md`
3. Pastikan `.env.local` berisi `WHATSAPP_BRIDGE_*` (sudah disiapkan di contoh).
4. **Restart** `npm run dev` → buka Admin → Diskusi → **Refresh** → QR muncul.

Tanpa Docker, QR **tidak bisa** muncul di localhost (bridge harus ada proses yang jalan).

### Di VPS (production — disarankan)

Jalankan bridge di server yang sama dengan PocketBase/Next:

```bash
cd /path/serbadigital
docker compose -f docker-compose.whatsapp.yml up -d
```

Env di hosting Next.js:

```env
WHATSAPP_BRIDGE_URL=http://127.0.0.1:8080
WHATSAPP_BRIDGE_API_KEY=serbadigital-local-bridge-key
```

Webhook (pesan masuk): `https://serbadigitalid.com/api/whatsapp/webhook?secret=...`

Webhook arahkan ke:

`https://serbadigitalid.com/api/whatsapp/webhook?secret=GANTI_WEBHOOK_SECRET`

## Webhook (wajib — pesan masuk ke dashboard)

Tanpa webhook, Evolution **hanya** mengirim pesan keluar (balasan admin). Pesan **masuk** pelanggan **tidak** masuk ke Admin → Diskusi.

### Dev: Next.js di Windows + Docker di WSL

Container Evolution **tidak bisa** memanggil `localhost:3000`. Gunakan IP Windows dari WSL:

```bash
cat /etc/resolv.conf   # nameserver, mis. 172.19.16.1
```

`.env.local`:

```env
WHATSAPP_WEBHOOK_URL=http://172.19.16.1:3000/api/whatsapp/webhook
WHATSAPP_WEBHOOK_SECRET=random-webhook-secret
```

Daftarkan webhook ke instance (otomatis saat buka Admin → Diskusi, atau manual):

```bash
wsl curl -s -X POST -H "apikey: serbadigital-local-bridge-key" \
  -H "Content-Type: application/json" \
  --data-binary @scripts/evolution-webhook-body.json \
  http://127.0.0.1:8080/webhook/set/serbadigital
```

Uji dari container:

```bash
docker exec serbadigital-evolution-api wget -qO- http://172.19.16.1:3000/api/whatsapp/webhook
```

### Production

```env
WHATSAPP_WEBHOOK_URL=https://serbadigitalid.com/api/whatsapp/webhook?secret=...
```

## Variabel lingkungan (Next.js)

```env
WHATSAPP_BRIDGE_URL=http://127.0.0.1:8080
WHATSAPP_BRIDGE_API_KEY=sama-dengan-AUTHENTICATION_API_KEY
WHATSAPP_INSTANCE_NAME=serbadigital
WHATSAPP_WEBHOOK_SECRET=random-string-panjang
```

Tetap isi **Admin → Pengaturan → WhatsApp** (`social_whatsapp`) untuk tombol chat pelanggan di web.

## PocketBase

Tidak wajib koleksi baru. Field yang dipakai di `product_discussions`:

- `guest_contact_method` = `wa`
- `guest_contact_value` = nomor 62xxx
- `message` = pesan pelanggan
- `admin_reply` = balasan admin
- `product_name` = `WhatsApp` untuk thread dari bridge

Opsional: field `phone` / `whatsapp` di koleksi `users` agar thread tertaut ke akun jika nomor cocok.

## API

| Route | Fungsi |
|-------|--------|
| `GET /api/whatsapp/session` | Admin: status + QR |
| `POST /api/whatsapp/send` | Admin: kirim teks ke nomor |
| `POST /api/whatsapp/webhook` | Bridge: pesan masuk |
| `GET /api/store-contact` | Publik: nomor WA toko |

## Yang dihapus

- `POST /api/chat` (chat web)
- `GET /api/discussions/me`
- Widget chat di Navbar
- `src/lib/chatProductContext.ts` → diganti `src/lib/whatsappStorefront.ts`
