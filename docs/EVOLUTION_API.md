# Evolution API v2.3.7 — setup & troubleshooting

## Penyebab umum restart loop

| Gejala | Penyebab | Perbaikan |
|--------|----------|-----------|
| `Database provider invalid` | `DATABASE_PROVIDER` kosong/salah | Set `DATABASE_PROVIDER=postgresql` di `.env` |
| Same error | Hanya container `evolution-api` tanpa Postgres | Pakai `docker-compose.whatsapp.yml` **full stack** |
| Same error | URI pakai `localhost` bukan hostname service | Gunakan `@postgres:5432` di dalam Docker network |
| P1001 can't reach database | Postgres belum healthy / salah host | `depends_on` + healthcheck; host `postgres` |
| Restart setelah migrate | Password DB tidak sama dengan URI | Samakan `POSTGRES_PASSWORD` dan URI |

Evolution v2 **wajib** PostgreSQL (atau MySQL) + disarankan Redis. **Bukan** `DATABASE_URL` — gunakan **`DATABASE_CONNECTION_URI`**.

## Setup cepat

```bash
cp evolution.env.example .env
docker compose -f docker-compose.whatsapp.yml down
docker compose -f docker-compose.whatsapp.yml up -d
docker compose -f docker-compose.whatsapp.yml logs -f evolution-api
```

Tunggu log: migration selesai, server listening `:8080`.

- **Manager / QR:** http://127.0.0.1:8080/manager  
- **API key:** header `apikey: serbadigital-local-bridge-key` (sama dengan `AUTHENTICATION_API_KEY`)

## Reset bersih (jika DB korup / migrate gagal)

```bash
docker compose -f docker-compose.whatsapp.yml down -v
docker compose -f docker-compose.whatsapp.yml up -d
```

## Next.js

`.env.local`:

```env
WHATSAPP_BRIDGE_URL=http://127.0.0.1:8080
WHATSAPP_BRIDGE_API_KEY=serbadigital-local-bridge-key
WHATSAPP_INSTANCE_NAME=serbadigital
```

Restart `npm run dev` → Admin → Diskusi.

## QR code tidak muncul (Manager kosong / `{count:0}`)

**Penyebab yang paling sering ditemukan di log:**

```
error in validating connection
Timed Out
WebSocket was closed before the connection was established
```

Baileys gagal handshake ke server WhatsApp → QR tidak pernah dihasilkan. Admin panel dan Evolution Manager keduanya kosong.

**Perbaikan (urutan disarankan):**

1. **Upgrade image** ke `evoapicloud/evolution-api:v2.3.7` (sudah di `docker-compose.whatsapp.yml`):
   ```bash
   docker compose -f docker-compose.whatsapp.yml pull
   docker compose -f docker-compose.whatsapp.yml up -d
   ```

2. **Perbarui `.env`** (salin dari `evolution.env.example`):
   ```env
   CONFIG_SESSION_PHONE_VERSION=
   QRCODE_LIMIT=30
   NODE_OPTIONS=--dns-result-order=ipv4first
   ```
   Biarkan `CONFIG_SESSION_PHONE_VERSION` **kosong** agar versi WA Web diambil otomatis.

3. **Hapus instance duplikat** di Manager (mis. `serba tes`) — cukup satu instance `serbadigital`.

4. **Cek koneksi internet WSL** ke WhatsApp:
   ```bash
   curl -I https://web.whatsapp.com
   ```

5. **Verifikasi endpoint:**
   ```bash
   curl -s -H "apikey: serbadigital-local-bridge-key" \
     http://127.0.0.1:8080/instance/connect/serbadigital
   ```
   Harus ada `code` atau `pairingCode`, bukan hanya `{"count":0}`.

## Verifikasi

```bash
curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:8080/
docker exec evolution-postgres pg_isready -U evolution -d evolution
docker exec evolution-redis redis-cli ping
```
