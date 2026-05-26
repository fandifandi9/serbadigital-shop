#!/usr/bin/env bash
set -euo pipefail

# ============================================================
#  SSL Certificate Init (Let's Encrypt)
#  Jalankan SEKALI setelah DNS pointing aktif.
#
#  Prerequisite: NGINX container sudah jalan (HTTP only dulu)
# ============================================================

EMAIL="${1:-admin@serbadigitalid.com}"
CERTBOT_DIR="/opt/nginx/ssl/certbot"

echo "=== Downloading recommended TLS parameters ==="
mkdir -p "$CERTBOT_DIR/conf"
curl -s https://raw.githubusercontent.com/certbot/certbot/master/certbot-nginx/certbot_nginx/_internal/tls_configs/options-ssl-nginx.conf \
  > "$CERTBOT_DIR/conf/options-ssl-nginx.conf"
curl -s https://raw.githubusercontent.com/certbot/certbot/master/certbot/certbot/ssl-dhparams.pem \
  > "$CERTBOT_DIR/conf/ssl-dhparams.pem"

echo ""
echo "=== Requesting certificate for serbadigitalid.com ==="
docker run --rm \
  -v "$CERTBOT_DIR/conf:/etc/letsencrypt" \
  -v "$CERTBOT_DIR/www:/var/www/certbot" \
  certbot/certbot certonly \
    --webroot -w /var/www/certbot \
    --email "$EMAIL" \
    --agree-tos --no-eff-email \
    -d serbadigitalid.com \
    -d www.serbadigitalid.com \
    -d pb.serbadigitalid.com

echo ""
echo "=== Requesting certificate for serba.space ==="
docker run --rm \
  -v "$CERTBOT_DIR/conf:/etc/letsencrypt" \
  -v "$CERTBOT_DIR/www:/var/www/certbot" \
  certbot/certbot certonly \
    --webroot -w /var/www/certbot \
    --email "$EMAIL" \
    --agree-tos --no-eff-email \
    -d serba.space \
    -d www.serba.space \
    -d pb.serba.space

echo ""
echo "=== Reloading NGINX ==="
docker exec nginx-proxy nginx -s reload

echo ""
echo "SSL certificates installed successfully!"
echo "Certbot auto-renewal container will handle renewals."
