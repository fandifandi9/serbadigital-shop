#!/usr/bin/env bash
# Verifikasi Docker Engine native di WSL — jalankan: bash scripts/verify-docker-wsl.sh
set -euo pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

ok() { echo -e "${GREEN}OK${NC} $*"; }
warn() { echo -e "${YELLOW}WARN${NC} $*"; }
fail() { echo -e "${RED}FAIL${NC} $*"; exit 1; }

echo "=== Docker WSL verification ==="

DOCKER_BIN="$(command -v docker || true)"
if [[ -z "$DOCKER_BIN" ]]; then
  fail "docker tidak ditemukan. Install Docker Engine dulu (docs/WSL_DEVELOPMENT.md)."
fi

if [[ "$DOCKER_BIN" == *"/mnt/c/"* ]] || [[ "$DOCKER_BIN" == *"Docker/Docker"* ]]; then
  fail "docker masih mengarah ke Docker Desktop: $DOCKER_BIN — uninstall Desktop atau perbaiki PATH."
fi

[[ "$DOCKER_BIN" == "/usr/bin/docker" ]] && ok "docker binary: $DOCKER_BIN" || warn "docker binary: $DOCKER_BIN (diharapkan /usr/bin/docker)"

docker --version || fail "docker --version gagal"
docker compose version || fail "docker compose version gagal"

if docker info >/dev/null 2>&1; then
  ok "docker info (tanpa sudo)"
else
  fail "docker info gagal — jalankan: sudo usermod -aG docker \$USER && newgrp docker"
fi

echo ""
echo "=== hello-world ==="
docker run --rm hello-world || fail "hello-world gagal"

echo ""
echo "=== compose stack (opsional) ==="
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
if [[ -f "$ROOT/docker-compose.dev.yml" ]]; then
  cd "$ROOT"
  docker compose -f docker-compose.dev.yml ps 2>/dev/null || warn "stack belum di-up — jalankan: docker compose -f docker-compose.dev.yml up -d"
else
  warn "docker-compose.dev.yml tidak ditemukan"
fi

echo ""
ok "Semua cek dasar lulus."
