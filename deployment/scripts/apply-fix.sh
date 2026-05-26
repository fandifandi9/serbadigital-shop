#!/usr/bin/env bash
set -euo pipefail

# ============================================================
#  Apply Production Fix — ISP Timeout & WebSocket
#
#  PREREQUISITE:
#    Upload fixed configs ke /tmp/deploy-fix/ di VPS dulu:
#      scp -r deployment/nginx/* root@VPS:/tmp/deploy-fix/nginx/
#      scp deployment/docker-compose.nginx.yml root@VPS:/tmp/deploy-fix/
#
#  Jalankan: bash apply-fix.sh
# ============================================================

SRC="/tmp/deploy-fix"

echo "=== Step 1: Backup existing NGINX config ==="
BACKUP_DIR="/opt/backups/nginx-$(date +%Y%m%d_%H%M%S)"
mkdir -p "$BACKUP_DIR"
cp -r /opt/nginx/nginx.conf "$BACKUP_DIR/" 2>/dev/null || true
cp -r /opt/nginx/conf.d/ "$BACKUP_DIR/" 2>/dev/null || true
cp /opt/nginx/docker-compose.yml "$BACKUP_DIR/" 2>/dev/null || true
echo "Backup saved to $BACKUP_DIR"

echo ""
echo "=== Step 2: Copy new NGINX configs ==="
cp "$SRC/nginx/nginx.conf" /opt/nginx/nginx.conf
cp "$SRC/nginx/conf.d/ecommerce.conf" /opt/nginx/conf.d/ecommerce.conf
cp "$SRC/nginx/conf.d/erp.conf" /opt/nginx/conf.d/erp.conf
cp "$SRC/docker-compose.nginx.yml" /opt/nginx/docker-compose.yml
echo "New configs copied."

echo ""
echo "=== Step 3: Test NGINX config ==="
docker exec nginx-proxy nginx -t 2>&1 || {
  echo "NGINX config test FAILED! Reverting..."
  cp -r "$BACKUP_DIR/nginx.conf" /opt/nginx/nginx.conf
  cp -r "$BACKUP_DIR/conf.d/" /opt/nginx/
  docker exec nginx-proxy nginx -s reload
  echo "Reverted to backup. Fix config and retry."
  exit 1
}

echo ""
echo "=== Step 4: Recreate NGINX container (IPv6 port binding) ==="
cd /opt/nginx
docker compose down
docker compose up -d
echo "NGINX restarted with IPv6 support."

echo ""
echo "=== Step 5: Verify ==="
sleep 3
docker exec nginx-proxy nginx -t
echo ""
docker ps --filter "name=nginx-proxy" --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
echo ""

echo "=== Step 6: Test endpoints ==="
for url in "https://serbadigitalid.com" "https://pb.serbadigitalid.com/api/health" "https://serba.space" "https://pb.serba.space/api/health"; do
  HTTP_CODE=$(curl -so /dev/null -w '%{http_code}' --connect-timeout 10 "$url" 2>/dev/null || echo "000")
  echo "  $url → HTTP $HTTP_CODE"
done

echo ""
echo "=========================================="
echo "  Fix applied successfully!"
echo ""
echo "  PENTING — cek juga dari browser:"
echo "    1. Buka https://pb.serbadigitalid.com/api/health"
echo "    2. Buka https://pb.serbadigitalid.com/_/"
echo "    3. Test dari HP dengan data seluler (bukan WiFi)"
echo "    4. Minta teman di MyRepublic test akses"
echo "=========================================="
