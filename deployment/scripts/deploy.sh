#!/usr/bin/env bash
set -euo pipefail

# ============================================================
#  Deploy / Restart All Services
#  Usage: ./deploy.sh [all|nginx|erp|ecommerce]
# ============================================================

TARGET="${1:-all}"

deploy_nginx() {
  echo "=== Deploying NGINX Proxy ==="
  cd /opt/nginx
  docker compose -f docker-compose.yml up -d --force-recreate
  echo "NGINX proxy is up."
}

deploy_erp() {
  echo "=== Deploying ERP Stack ==="
  cd /opt/apps/erp
  docker compose -f docker-compose.yml pull
  docker compose -f docker-compose.yml up -d --force-recreate
  echo "ERP stack is up."
}

deploy_ecommerce() {
  echo "=== Deploying Ecommerce Stack ==="
  cd /opt/apps/ecommerce
  docker compose -f docker-compose.yml pull
  docker compose -f docker-compose.yml up -d --force-recreate
  echo "Ecommerce stack is up."
}

case "$TARGET" in
  all)
    deploy_nginx
    echo ""
    deploy_erp
    echo ""
    deploy_ecommerce
    ;;
  nginx)
    deploy_nginx
    ;;
  erp)
    deploy_erp
    ;;
  ecommerce)
    deploy_ecommerce
    ;;
  *)
    echo "Usage: $0 [all|nginx|erp|ecommerce]"
    exit 1
    ;;
esac

echo ""
echo "=== Container Status ==="
docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
