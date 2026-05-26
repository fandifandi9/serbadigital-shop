#!/usr/bin/env bash
set -euo pipefail

# ============================================================
#  VPS Production Audit & Fix
#  Jalankan di VPS: bash vps-audit-fix.sh
#
#  Script ini HANYA audit & log. Perbaikan manual setelah review.
# ============================================================

GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

ok()   { echo -e "${GREEN}[OK]${NC} $1"; }
warn() { echo -e "${YELLOW}[WARN]${NC} $1"; }
fail() { echo -e "${RED}[FAIL]${NC} $1"; }

echo "=========================================="
echo "  VPS Production Audit"
echo "  $(date)"
echo "=========================================="
echo ""

# --- 1. Docker Status ---
echo "=== [1/15] Docker Status ==="
if command -v docker &>/dev/null; then
  ok "Docker installed: $(docker --version)"
else
  fail "Docker NOT installed"
fi
echo ""

# --- 2. Container Status ---
echo "=== [2/15] Container Status ==="
docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}" 2>/dev/null || fail "Cannot list containers"
echo ""
EXPECTED_CONTAINERS="nginx-proxy ecom-pocketbase ecom-app erp-pocketbase erp-app certbot"
for c in $EXPECTED_CONTAINERS; do
  STATUS=$(docker inspect --format='{{.State.Status}}' "$c" 2>/dev/null || echo "missing")
  HEALTH=$(docker inspect --format='{{.State.Health.Status}}' "$c" 2>/dev/null || echo "n/a")
  if [ "$STATUS" = "running" ]; then
    ok "$c: running (health: $HEALTH)"
  else
    fail "$c: $STATUS"
  fi
done
echo ""

# --- 3. Docker Networks ---
echo "=== [3/15] Docker Networks ==="
docker network ls --format "{{.Name}}" 2>/dev/null
for net in proxy-net erp-net ecom-net; do
  if docker network inspect "$net" &>/dev/null; then
    ok "Network $net exists"
  else
    fail "Network $net MISSING — create with: docker network create $net"
  fi
done
echo ""

# --- 4. Port Binding ---
echo "=== [4/15] Port Binding (80/443 only should be exposed) ==="
echo "IPv4:"
ss -tlnp | grep -E ':(80|443|8090|8091|3000|3001)\s' 2>/dev/null || echo "  (no matches)"
echo "IPv6:"
ss -tlnp6 | grep -E ':(80|443|8090|8091|3000|3001)\s' 2>/dev/null || echo "  (no matches)"
echo ""
if ss -tlnp | grep -q ':8090\s'; then
  fail "Port 8090 exposed to public! Should only be internal Docker."
fi
if ss -tlnp | grep -q ':8091\s'; then
  fail "Port 8091 exposed to public! Should only be internal Docker."
fi
echo ""

# --- 5. UFW Firewall ---
echo "=== [5/15] UFW Firewall ==="
if command -v ufw &>/dev/null; then
  ufw status verbose 2>/dev/null || warn "UFW status check failed"
else
  warn "UFW not installed"
fi
echo ""

# --- 6. IPv6 Check ---
echo "=== [6/15] IPv6 Configuration ==="
IPV6=$(ip -6 addr show scope global 2>/dev/null | head -5)
if [ -n "$IPV6" ]; then
  ok "IPv6 global address found:"
  echo "$IPV6"
  echo ""
  echo "NGINX must listen [::]:80 and [::]:443 for IPv6 ISPs!"
else
  ok "No IPv6 global address (IPv4 only — OK)"
fi
echo ""

# --- 7. DNS Check ---
echo "=== [7/15] DNS Resolution ==="
for domain in serbadigitalid.com pb.serbadigitalid.com serba.space pb.serba.space; do
  A=$(dig +short A "$domain" 2>/dev/null || echo "FAIL")
  AAAA=$(dig +short AAAA "$domain" 2>/dev/null || echo "none")
  echo "  $domain"
  echo "    A:    $A"
  echo "    AAAA: $AAAA"
  if [ -z "$A" ] || [ "$A" = "FAIL" ]; then
    fail "  No A record for $domain!"
  fi
done
echo ""

# --- 8. SSL Certificates ---
echo "=== [8/15] SSL Certificates ==="
for domain in serbadigitalid.com serba.space; do
  CERT="/opt/nginx/ssl/certbot/conf/live/$domain/fullchain.pem"
  if [ -f "$CERT" ]; then
    EXPIRY=$(openssl x509 -enddate -noout -in "$CERT" 2>/dev/null | cut -d= -f2)
    ok "$domain cert exists, expires: $EXPIRY"
  else
    fail "$domain cert NOT FOUND at $CERT"
  fi
done
echo ""

# --- 9. NGINX Config Test ---
echo "=== [9/15] NGINX Config Test ==="
docker exec nginx-proxy nginx -t 2>&1 || fail "NGINX config test failed!"
echo ""

# --- 10. NGINX IPv6 Listen Check ---
echo "=== [10/15] NGINX IPv6 Listen Directives ==="
if docker exec nginx-proxy grep -r "listen \[::\]" /etc/nginx/ 2>/dev/null | head -5; then
  ok "IPv6 listen directives found"
else
  fail "NO IPv6 listen directives in NGINX! Add 'listen [::]:80' and 'listen [::]:443 ssl'"
fi
echo ""

# --- 11. WebSocket Map Check ---
echo "=== [11/15] NGINX WebSocket Map ==="
if docker exec nginx-proxy grep -q 'connection_upgrade' /etc/nginx/nginx.conf 2>/dev/null; then
  ok "WebSocket upgrade map found"
else
  fail "WebSocket upgrade map MISSING — hardcoded Connection header will break normal HTTP"
fi
echo ""

# --- 12. PocketBase Health ---
echo "=== [12/15] PocketBase Health Endpoints ==="
for name_port in "ecom-pocketbase:8090" "erp-pocketbase:8091"; do
  CONTAINER=$(echo "$name_port" | cut -d: -f1)
  PORT=$(echo "$name_port" | cut -d: -f2)
  HEALTH=$(docker exec "$CONTAINER" wget -qO- "http://127.0.0.1:$PORT/api/health" 2>/dev/null || echo "FAIL")
  if echo "$HEALTH" | grep -q '"code":200'; then
    ok "$CONTAINER health OK"
  else
    fail "$CONTAINER health FAILED: $HEALTH"
  fi
done
echo ""

# --- 13. External Connectivity Test ---
echo "=== [13/15] External HTTPS Test ==="
for url in "https://serbadigitalid.com" "https://pb.serbadigitalid.com/api/health" "https://serba.space" "https://pb.serba.space/api/health"; do
  HTTP_CODE=$(curl -so /dev/null -w '%{http_code}' --connect-timeout 10 "$url" 2>/dev/null || echo "000")
  if [ "$HTTP_CODE" = "200" ] || [ "$HTTP_CODE" = "301" ] || [ "$HTTP_CODE" = "302" ]; then
    ok "$url → HTTP $HTTP_CODE"
  else
    fail "$url → HTTP $HTTP_CODE"
  fi
done
echo ""

# --- 14. Volume Separation Check ---
echo "=== [14/15] Volume Separation ==="
ECOM_VOL=$(docker inspect ecom-pocketbase --format='{{range .Mounts}}{{.Source}}:{{.Destination}} {{end}}' 2>/dev/null || echo "N/A")
ERP_VOL=$(docker inspect erp-pocketbase --format='{{range .Mounts}}{{.Source}}:{{.Destination}} {{end}}' 2>/dev/null || echo "N/A")
echo "  Ecommerce PB volumes: $ECOM_VOL"
echo "  ERP PB volumes:       $ERP_VOL"
if echo "$ECOM_VOL" | grep -q "ecommerce" && echo "$ERP_VOL" | grep -q "erp"; then
  ok "Volumes properly separated"
else
  warn "Check volume paths carefully!"
fi
echo ""

# --- 15. Environment Check ---
echo "=== [15/15] Environment Files ==="
for envfile in /opt/apps/ecommerce/.env /opt/apps/erp/.env; do
  if [ -f "$envfile" ]; then
    ok "$envfile exists"
    if grep -q "localhost" "$envfile" 2>/dev/null; then
      fail "  CONTAINS 'localhost' — fix for production!"
    fi
    if grep -q "127.0.0.1" "$envfile" 2>/dev/null; then
      fail "  CONTAINS '127.0.0.1' — fix for production!"
    fi
    PB_PUBLIC=$(grep "NEXT_PUBLIC_POCKETBASE_URL" "$envfile" 2>/dev/null | head -1)
    echo "  $PB_PUBLIC"
  else
    warn "$envfile NOT FOUND"
  fi
done
echo ""

echo "=========================================="
echo "  Audit complete: $(date)"
echo "=========================================="
