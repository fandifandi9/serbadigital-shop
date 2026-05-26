# Serbadigital — VPS Production Deployment Guide

## Arsitektur

```
Internet (HTTPS 443)
        │
    ┌───┴───┐
    │ NGINX │  ← reverse proxy + SSL termination
    └───┬───┘
        │ proxy-net (Docker network)
   ┌────┼────────────────────┐
   │                         │
   │  ┌──────────────┐       │  ┌──────────────┐
   │  │ ECOMMERCE    │       │  │ ERP          │
   │  │ Next.js :3000│       │  │ Next.js :3001│
   │  │ PB      :8090│       │  │ PB      :8091│
   │  └──────────────┘       │  └──────────────┘
   │     ecom-net             │     erp-net
   └──────────────────────────┘
```

### Domain Mapping

| Domain | Service | Internal Port |
|---|---|---|
| `serbadigitalid.com` | Ecommerce Next.js | 3000 |
| `pb.serbadigitalid.com` | PocketBase Ecommerce | 8090 |
| `serba.space` | ERP Next.js | 3001 |
| `pb.serba.space` | PocketBase ERP | 8091 |

### Folder Structure

```
/opt/
├── apps/
│   ├── erp/                 ← docker-compose.yml + .env
│   ├── ecommerce/           ← docker-compose.yml + .env
│   └── scripts/             ← backup.sh, monitor.sh, deploy.sh
├── data/
│   ├── erp-pocketbase/      ← pb_data + pb_migrations
│   └── ecommerce-pocketbase/← pb_data + pb_migrations
├── nginx/
│   ├── docker-compose.yml
│   ├── nginx.conf
│   ├── conf.d/
│   │   ├── ecommerce.conf
│   │   └── erp.conf
│   └── ssl/certbot/         ← Let's Encrypt certificates
├── backups/
│   ├── erp/
│   └── ecommerce/
└── logs/
```

---

## Step-by-Step Deployment

### 1. Prerequisite: DNS

Pastikan DNS A record mengarah ke IP VPS:

```
serbadigitalid.com     → IP_VPS
www.serbadigitalid.com → IP_VPS
pb.serbadigitalid.com  → IP_VPS
serba.space            → IP_VPS
www.serba.space        → IP_VPS
pb.serba.space         → IP_VPS
```

### 2. Upload Files ke VPS

```bash
# Dari local machine
scp -r deployment/* root@IP_VPS:/tmp/deploy/
```

### 3. Setup VPS (sekali)

```bash
ssh root@IP_VPS

# Jalankan setup script
chmod +x /tmp/deploy/setup.sh
bash /tmp/deploy/setup.sh
```

Script ini akan:
- Install Docker Engine
- Buat folder structure
- Buat Docker networks (proxy-net, erp-net, ecom-net)
- Setup UFW firewall (hanya 22, 80, 443)
- Setup fail2ban
- Setup backup cron

### 4. Copy Config Files

```bash
# NGINX
cp /tmp/deploy/docker-compose.nginx.yml /opt/nginx/docker-compose.yml
cp /tmp/deploy/nginx/nginx.conf /opt/nginx/nginx.conf
cp /tmp/deploy/nginx/conf.d/* /opt/nginx/conf.d/

# Ecommerce
cp /tmp/deploy/docker-compose.ecommerce.yml /opt/apps/ecommerce/docker-compose.yml
cp /tmp/deploy/.env.ecommerce.example /opt/apps/ecommerce/.env
nano /opt/apps/ecommerce/.env  # Edit values

# ERP
cp /tmp/deploy/docker-compose.erp.yml /opt/apps/erp/docker-compose.yml
cp /tmp/deploy/.env.erp.example /opt/apps/erp/.env
nano /opt/apps/erp/.env  # Edit values

# Scripts
mkdir -p /opt/apps/scripts
cp /tmp/deploy/scripts/* /opt/apps/scripts/
chmod +x /opt/apps/scripts/*.sh
```

### 5. Build & Push Docker Image (Ecommerce)

Di local machine (atau CI/CD):

```bash
# Build image
docker build -t serbadigital/ecommerce:latest .

# Tag untuk registry (contoh Docker Hub)
docker tag serbadigital/ecommerce:latest your-dockerhub/ecommerce:latest
docker push your-dockerhub/ecommerce:latest
```

Atau build langsung di VPS:

```bash
# Clone repo ke VPS
cd /tmp
git clone https://github.com/your-repo/serbadigital.git
cd serbadigital
docker build -t serbadigital/ecommerce:latest .
```

### 6. SSL Setup (pertama kali)

Sebelum SSL, NGINX harus jalan dengan HTTP only. Temporary, comment block `listen 443` di nginx conf dan jalankan:

```bash
# Start NGINX (HTTP only dulu)
cd /opt/nginx
docker compose up -d

# Request SSL certificates
bash /opt/apps/scripts/ssl-init.sh admin@serbadigitalid.com

# Uncomment kembali block listen 443, lalu:
docker compose restart
```

### 7. Start All Services

```bash
bash /opt/apps/scripts/deploy.sh all
```

Atau per-service:

```bash
bash /opt/apps/scripts/deploy.sh nginx
bash /opt/apps/scripts/deploy.sh erp
bash /opt/apps/scripts/deploy.sh ecommerce
```

### 8. Setup Monitoring Cron

```bash
# Monitor setiap 5 menit
(crontab -l 2>/dev/null; echo "*/5 * * * * /opt/apps/scripts/monitor.sh >> /opt/logs/monitor.log 2>&1") | crontab -
```

---

## Operasi Harian

### Update Ecommerce App

```bash
# Build & push image baru (local/CI)
docker build -t serbadigital/ecommerce:latest .

# Di VPS
cd /opt/apps/ecommerce
docker compose pull
docker compose up -d --force-recreate app
```

### Update ERP App

```bash
cd /opt/apps/erp
docker compose pull
docker compose up -d --force-recreate app
```

### Lihat Logs

```bash
# Semua container
docker ps

# Logs spesifik
docker logs ecom-app --tail 100 -f
docker logs ecom-pocketbase --tail 100 -f
docker logs erp-app --tail 100 -f
docker logs nginx-proxy --tail 100 -f
```

### Manual Backup

```bash
bash /opt/apps/scripts/backup.sh
```

### Restore Backup

```bash
# Stop PocketBase container dulu
cd /opt/apps/ecommerce
docker compose stop pocketbase

# Restore
cd /opt/backups/ecommerce
tar -xzf ecommerce_20260525_030000.tar.gz -C /opt/data/ecommerce-pocketbase/

# Start kembali
cd /opt/apps/ecommerce
docker compose start pocketbase
```

### SSL Manual Renew

```bash
docker exec certbot certbot renew --quiet
docker exec nginx-proxy nginx -s reload
```

---

## Keamanan

| Aspek | Status |
|---|---|
| UFW Firewall | SSH + 80 + 443 only |
| fail2ban | Auto-block brute force |
| Port internal | Tidak di-expose ke publik |
| Docker network | Terpisah per aplikasi |
| Volume | Terpisah per aplikasi |
| HTTPS | Let's Encrypt auto-renew |
| Rate limiting | NGINX (30r/s general, 10r/s API) |
| Security headers | X-Frame-Options, X-Content-Type, XSS |

## Troubleshooting

### Container tidak start

```bash
docker ps -a                    # Lihat semua container
docker logs <container> --tail 50  # Lihat error logs
docker inspect <container>       # Detail config
```

### SSL certificate error

```bash
# Cek certificate
docker exec certbot certbot certificates

# Force renew
docker exec certbot certbot renew --force-renewal
docker exec nginx-proxy nginx -s reload
```

### Disk penuh

```bash
# Cek disk usage
df -h
ncdu /opt/data

# Cleanup Docker
docker system prune -f
docker image prune -a -f
```

### PocketBase unreachable

```bash
# Cek apakah container jalan
docker ps | grep pocketbase

# Cek health
docker inspect --format='{{.State.Health.Status}}' ecom-pocketbase

# Restart
docker restart ecom-pocketbase
```
