# Development WSL Ubuntu — Docker Engine native (tanpa Docker Desktop)

Panduan untuk **Windows 10 + WSL2 Ubuntu + Cursor**, project **Serbadigital ERP**:

| Service | Port | Fungsi |
|---------|------|--------|
| **PocketBase** | 8090 | Database utama aplikasi |
| **Evolution API** | 8080 | WhatsApp bridge (scan QR di admin) |
| **Redis** | 6379 | Cache Evolution API |
| **PostgreSQL** | 5432 | Opsional (profile `postgres`) |

---

## 0. Hapus / nonaktifkan Docker Desktop (hindari bentrok)

### Opsi A — Uninstall (disarankan)

**Windows:** Settings → Apps → **Docker Desktop** → Uninstall.

### Opsi B — Desktop tetap terpasang tapi dimatikan

1. Quit Docker Desktop dari system tray.
2. Docker Desktop → Settings → **Resources → WSL integration** → **matikan** semua distro Ubuntu.
3. Jangan start Docker Desktop lagi saat dev di WSL.

### Bersihkan PATH di WSL (jika `which docker` masih ke Windows)

```bash
grep -n docker ~/.bashrc ~/.profile 2>/dev/null || true
# Hapus baris yang menambah /mnt/c/Program Files/Docker/... ke PATH
```

Setelah install Engine native, pastikan:

```bash
which docker
# harus: /usr/bin/docker
```

---

## 1. Aktifkan systemd di WSL

**PowerShell (Administrator):**

```powershell
notepad $env:USERPROFILE\.wslconfig
```

```ini
[wsl2]
memory=4GB
processors=4

[boot]
systemd=true
```

```powershell
wsl --shutdown
```

Buka **Ubuntu** lagi, cek:

```bash
systemctl --version
```

---

## 2. Install Docker Engine + Compose (otomatis)

Dari root project di WSL:

```bash
cd /mnt/b/Coding/Serbadigital
# disarankan copy ke ~/projects untuk performa:
# cp -r /mnt/b/Coding/Serbadigital ~/projects/Serbadigital && cd ~/projects/Serbadigital

chmod +x scripts/install-docker-engine-wsl.sh scripts/verify-docker-wsl.sh
bash scripts/install-docker-engine-wsl.sh
```

**Tutup terminal WSL**, buka Ubuntu baru:

```bash
newgrp docker
```

### Atau install manual

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y ca-certificates curl gnupg lsb-release

sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
sudo chmod a+r /etc/apt/keyrings/docker.gpg

echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

sudo systemctl enable docker
sudo systemctl start docker

sudo usermod -aG docker $USER
newgrp docker
```

Jika **tanpa systemd**:

```bash
sudo service docker start
```

---

## 3. Restart WSL (setelah uninstall Desktop / ubah .wslconfig)

**PowerShell:**

```powershell
wsl --shutdown
```

Buka Ubuntu, start docker:

```bash
sudo systemctl start docker
# atau: sudo service docker start
```

---

## 4. Verifikasi Docker

```bash
docker --version
docker compose version
docker run hello-world
bash scripts/verify-docker-wsl.sh
```

Semua harus sukses **tanpa** `sudo`.

---

## 5. Node.js di WSL (untuk Next.js)

```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
source ~/.bashrc
nvm install 20
nvm use 20
node --version
npm --version
```

---

## 6. Environment project

### Dev lokal — PocketBase di Docker

```bash
cp .env.docker.example .env.local
nano .env.local
```

Isi `POCKETBASE_ADMIN_EMAIL` / `PASSWORD` setelah buat admin di PB UI.

### Dev — PocketBase di VPS (seperti sekarang)

Tetap pakai URL `https://pb.serbadigitalid.com` di `.env.local` (tanpa container pocketbase).

---

## 7. Jalankan Docker Compose

### Stack utama (PocketBase + Redis + Evolution API)

```bash
docker compose -f docker-compose.dev.yml up -d
docker compose -f docker-compose.dev.yml ps
```

### + PostgreSQL opsional

```bash
docker compose -f docker-compose.dev.yml --profile postgres up -d
```

### Cek health

```bash
curl -s http://127.0.0.1:8090/api/health
curl -s http://127.0.0.1:8080 | head
docker exec serbadigital-redis redis-cli ping
```

### PocketBase pertama kali

1. Buka http://127.0.0.1:8090/_/
2. Buat akun **superuser** admin
3. Import / buat koleksi sesuai production (orders, settings, product_discussions, …)
4. **Settings → Application** → Allowed origins: `http://localhost:3000`
5. Samakan credential di `.env.local` dengan superuser

### WhatsApp QR di admin

1. Pastikan container `serbadigital-evolution-api` **running**
2. `.env.local`: `WHATSAPP_BRIDGE_URL=http://127.0.0.1:8080`
3. `npm run dev` (restart setelah ubah env)
4. http://localhost:3000/admin/discussions → Refresh → scan QR

---

## 8. Jalankan Next.js dari WSL (Cursor)

Di Cursor: **File → Open Folder** → pilih path WSL, mis. `\\wsl$\Ubuntu\home\<user>\projects\Serbadigital` atau folder di `/mnt/b/...`.

```bash
cd ~/projects/Serbadigital   # sesuaikan
npm install
npm run dev
```

Browser Windows: http://localhost:3000

---

## 9. Perintah berguna

```bash
# Log
docker compose -f docker-compose.dev.yml logs -f pocketbase
docker compose -f docker-compose.dev.yml logs -f evolution-api

# Stop
docker compose -f docker-compose.dev.yml down

# Stop + hapus volume (reset data PB lokal)
docker compose -f docker-compose.dev.yml down -v
```

---

## 10. Troubleshooting

### `docker: command not found` atau path `/mnt/c/Program Files/Docker`

- Uninstall Docker Desktop.
- `wsl --shutdown`, buka Ubuntu.
- Ulangi install Engine (bagian 2).
- `which docker` → `/usr/bin/docker`

### `permission denied` pada `/var/run/docker.sock`

```bash
sudo usermod -aG docker $USER
wsl --shutdown
```

Login Ubuntu lagi, `docker run hello-world` tanpa sudo.

### `Cannot connect to the Docker daemon`

```bash
sudo systemctl status docker
sudo systemctl start docker
# atau
sudo service docker start
```

### Port 8090 / 8080 / 6379 sudah dipakai

```bash
sudo ss -tlnp | grep -E '8090|8080|6379|5432'
```

Stop proses lain atau ubah port di `docker-compose.dev.yml`.

### PocketBase kosong / login gagal di app

- PB lokal = database **baru**; perlu setup koleksi atau restore backup dari VPS.
- Atau tetap arahkan `.env.local` ke `https://pb.serbadigitalid.com`.

### Evolution API restart terus

```bash
docker compose -f docker-compose.dev.yml logs evolution-api
```

Pastikan Redis healthy: `docker compose -f docker-compose.dev.yml up -d redis` dulu.

### `npm run dev` lambat di `/mnt/b/...`

Pindah repo ke `~/projects/Serbadigital` di filesystem Linux WSL.

### Cursor tidak lihat perubahan file

Buka folder via path WSL (`\\wsl$\...`) bukan hanya `B:\` jika dev server jalan di WSL.

---

## Ringkasan cepat

```powershell
# Windows — sekali
wsl --shutdown
```

```bash
# Ubuntu WSL
bash scripts/install-docker-engine-wsl.sh
# logout/login WSL
newgrp docker
docker --version
docker compose version
docker run hello-world

docker compose -f docker-compose.dev.yml up -d
cp .env.docker.example .env.local
# setup PB di :8090/_/
npm install && npm run dev
```
