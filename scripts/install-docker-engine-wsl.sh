#!/usr/bin/env bash
# Install Docker Engine + Compose plugin di Ubuntu WSL (tanpa Docker Desktop)
# Jalankan: bash scripts/install-docker-engine-wsl.sh
set -euo pipefail

if [[ "$(id -u)" -eq 0 ]]; then
  echo "Jangan jalankan script ini sebagai root. Gunakan user biasa (sudo akan diminta)."
  exit 1
fi

echo "==> Update apt"
sudo apt-get update -y
sudo apt-get install -y ca-certificates curl gnupg lsb-release

echo "==> Docker GPG + repository"
sudo install -m 0755 -d /etc/apt/keyrings
if [[ ! -f /etc/apt/keyrings/docker.gpg ]]; then
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
  sudo chmod a+r /etc/apt/keyrings/docker.gpg
fi

echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu \
  $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | \
  sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

sudo apt-get update -y

echo "==> Install packages"
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

echo "==> Enable & start docker"
if command -v systemctl >/dev/null 2>&1 && systemctl is-system-running >/dev/null 2>&1; then
  sudo systemctl enable docker
  sudo systemctl start docker
else
  sudo service docker start || true
fi

echo "==> User group docker (tanpa sudo)"
sudo usermod -aG docker "$USER"

echo ""
echo "Selesai. TUTUP terminal WSL, buka lagi Ubuntu, lalu jalankan:"
echo "  newgrp docker"
echo "  bash scripts/verify-docker-wsl.sh"
