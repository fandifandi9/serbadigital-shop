#!/usr/bin/env bash
set -euo pipefail

# ============================================================
#  Serbadigital VPS Production Setup
#  Menjalankan script ini SEKALI di VPS Ubuntu baru.
# ============================================================

echo "=== [1/7] Update system ==="
apt-get update && apt-get upgrade -y
apt-get install -y curl wget git unzip ufw fail2ban htop ncdu jq

echo "=== [2/7] Install Docker Engine ==="
if ! command -v docker &>/dev/null; then
  curl -fsSL https://get.docker.com | sh
  systemctl enable docker
  systemctl start docker
  echo "Docker installed: $(docker --version)"
else
  echo "Docker already installed: $(docker --version)"
fi

echo "=== [3/7] Create folder structure ==="
mkdir -p /opt/apps/erp
mkdir -p /opt/apps/ecommerce
mkdir -p /opt/data/erp-pocketbase/pb_data
mkdir -p /opt/data/erp-pocketbase/pb_migrations
mkdir -p /opt/data/ecommerce-pocketbase/pb_data
mkdir -p /opt/data/ecommerce-pocketbase/pb_migrations
mkdir -p /opt/nginx/conf.d
mkdir -p /opt/nginx/ssl/certbot/conf
mkdir -p /opt/nginx/ssl/certbot/www
mkdir -p /opt/backups/erp
mkdir -p /opt/backups/ecommerce
mkdir -p /opt/logs

echo "=== [4/7] Create Docker networks ==="
docker network create proxy-net   2>/dev/null || true
docker network create erp-net     2>/dev/null || true
docker network create ecom-net    2>/dev/null || true

echo "=== [5/7] Setup UFW Firewall ==="
ufw default deny incoming
ufw default allow outgoing
ufw allow ssh
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable
ufw status verbose

echo "=== [6/7] Setup fail2ban ==="
systemctl enable fail2ban
systemctl start fail2ban

echo "=== [7/7] Setup backup cron ==="
BACKUP_SCRIPT="/opt/apps/scripts/backup.sh"
if [ -f "$BACKUP_SCRIPT" ]; then
  chmod +x "$BACKUP_SCRIPT"
  CRON_LINE="0 3 * * * $BACKUP_SCRIPT >> /opt/logs/backup.log 2>&1"
  (crontab -l 2>/dev/null | grep -v "$BACKUP_SCRIPT"; echo "$CRON_LINE") | crontab -
  echo "Backup cron set: daily 03:00"
fi

echo ""
echo "============================================"
echo "  VPS base setup complete!"
echo "  Next steps:"
echo "    1. Copy .env files to /opt/apps/erp/ and /opt/apps/ecommerce/"
echo "    2. Copy docker-compose files"
echo "    3. Copy nginx configs to /opt/nginx/"
echo "    4. Run ssl-init.sh to get SSL certificates"
echo "    5. Start services with deploy.sh"
echo "============================================"
