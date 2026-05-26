# Cloudflare Setup — Fix ISP Routing Issue

## Masalah
IP VPS Hostinger `72.62.194.224` tidak bisa dijangkau dari MyRepublic
karena masalah routing BGP. Ping 100% loss, traceroute mati di hop 12.

## Solusi
Gunakan Cloudflare sebagai reverse proxy (CDN). User connect ke Cloudflare IP
(yang dijangkau semua ISP Indonesia), Cloudflare forward ke VPS.

```
User (MyRepublic) → Cloudflare Edge (Jakarta) → VPS Hostinger
User (Indihome)   → Cloudflare Edge (Jakarta) → VPS Hostinger
User (Telkomsel)  → Cloudflare Edge (Jakarta) → VPS Hostinger
```

---

## Step 1: Daftar/Login Cloudflare

1. Buka https://dash.cloudflare.com
2. Login atau buat akun baru (gratis)

## Step 2: Tambah Domain `serbadigitalid.com`

1. Klik **"Add a Site"**
2. Masukkan: `serbadigitalid.com`
3. Pilih plan **Free**
4. Cloudflare akan scan DNS records yang ada

## Step 3: Setup DNS Records di Cloudflare

Pastikan SEMUA record menggunakan **Proxied** (awan oranye):

| Type | Name | Content | Proxy |
|------|------|---------|-------|
| A | `serbadigitalid.com` | `72.62.194.224` | Proxied ☁️ |
| A | `www` | `72.62.194.224` | Proxied ☁️ |
| A | `pb` | `72.62.194.224` | Proxied ☁️ |

**PENTING:** Pastikan `pb` (untuk pb.serbadigitalid.com) juga **Proxied** (oranye),
BUKAN DNS Only (abu-abu). Jika abu-abu, user langsung connect ke VPS IP
dan MyRepublic tidak bisa akses.

## Step 4: Ganti Nameserver Domain

Cloudflare akan memberikan 2 nameserver, contoh:
- `aria.ns.cloudflare.com`
- `bruce.ns.cloudflare.com`

Ubah nameserver domain di registrar (Hostinger/Niagahoster/dll):
1. Login ke panel domain registrar
2. Cari "Nameservers" atau "DNS Management"
3. Ganti ke Cloudflare nameservers
4. Tunggu propagasi 1-24 jam (biasanya 15-30 menit)

## Step 5: SSL/TLS Settings di Cloudflare

1. Buka **SSL/TLS** di dashboard Cloudflare
2. Set mode: **Full (Strict)**
   - Cloudflare → VPS pakai HTTPS
   - VPS harus punya SSL certificate (Let's Encrypt sudah ada)
3. Di tab **Edge Certificates**:
   - Always Use HTTPS: **ON**
   - Automatic HTTPS Rewrites: **ON**
   - Minimum TLS Version: **TLS 1.2**

## Step 6: Cloudflare Settings untuk PocketBase

### WebSocket Support
1. Buka **Network** di dashboard Cloudflare
2. **WebSockets**: Pastikan **ON** (wajib untuk PocketBase realtime)

### Caching Rules
PocketBase API **jangan** di-cache oleh Cloudflare.

1. Buka **Caching** → **Cache Rules**
2. Buat rule baru:
   - **Name**: "Skip cache PocketBase API"
   - **When**: Hostname equals `pb.serbadigitalid.com`
   - **Then**: Cache eligibility = **Bypass cache**
3. Save

### Page Rules (alternatif jika Cache Rules tidak tersedia)
1. Buka **Rules** → **Page Rules**
2. Buat rule: `pb.serbadigitalid.com/*`
   - Cache Level: **Bypass**
   - SSL: **Full (Strict)**

## Step 7: Ulangi untuk Domain `serba.space`

Lakukan Step 2-6 yang sama untuk domain `serba.space`:

| Type | Name | Content | Proxy |
|------|------|---------|-------|
| A | `serba.space` | `72.62.194.224` | Proxied ☁️ |
| A | `www` | `72.62.194.224` | Proxied ☁️ |
| A | `pb` | `72.62.194.224` | Proxied ☁️ |

Buat Cache Rules yang sama untuk `pb.serba.space`.

## Step 8: Verifikasi

Setelah nameserver propagasi selesai:

```bash
# Dari PC (MyRepublic)
nslookup serbadigitalid.com
# Harus resolve ke Cloudflare IP (104.x.x.x atau 172.x.x.x), BUKAN 72.62.194.224

nslookup pb.serbadigitalid.com
# Harus resolve ke Cloudflare IP juga

# Test akses
curl -I https://pb.serbadigitalid.com/api/health
```

## Step 9: VPS — Hanya izinkan Cloudflare IP

Setelah Cloudflare aktif, tambahkan keamanan: hanya izinkan traffic dari Cloudflare.

```bash
# Di VPS:
# Download Cloudflare IP ranges
curl -s https://www.cloudflare.com/ips-v4 > /tmp/cf-ips-v4.txt
curl -s https://www.cloudflare.com/ips-v6 > /tmp/cf-ips-v6.txt

# UFW: allow Cloudflare IPs only for 80/443
ufw delete allow 80/tcp
ufw delete allow 443/tcp

while read ip; do
  ufw allow from $ip to any port 80,443 proto tcp
done < /tmp/cf-ips-v4.txt

while read ip; do
  ufw allow from $ip to any port 80,443 proto tcp
done < /tmp/cf-ips-v6.txt

ufw reload
```

**CATATAN:** Jangan lakukan Step 9 sebelum Cloudflare benar-benar aktif,
karena akan memblokir semua akses langsung.

---

## Troubleshooting

### Masih timeout setelah setup Cloudflare?
- Cek nameserver sudah berubah: `nslookup serbadigitalid.com`
- IP harus Cloudflare (104.x.x.x), bukan VPS langsung (72.62.x.x)
- Propagasi DNS bisa sampai 24 jam

### PocketBase realtime/WebSocket tidak jalan?
- Pastikan WebSockets **ON** di Cloudflare Network settings
- Pastikan `pb.serbadigitalid.com` DNS record = **Proxied** (bukan DNS Only)

### Upload file gagal?
- Cloudflare Free plan limit upload 100MB
- Cek **Network** → **Max Upload Size** di Cloudflare dashboard

### Error 520/521/522 di Cloudflare?
- 521 = VPS down, cek `docker ps` di VPS
- 522 = VPS tidak respond, cek NGINX dan firewall
- 520 = unknown error, cek NGINX logs
