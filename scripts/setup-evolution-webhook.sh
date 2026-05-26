#!/usr/bin/env bash
set -e
KEY="${WHATSAPP_BRIDGE_API_KEY:-serbadigital-local-bridge-key}"
BASE="${WHATSAPP_BRIDGE_URL:-http://127.0.0.1:8080}"
INSTANCE="${WHATSAPP_INSTANCE_NAME:-serbadigital}"
WEBHOOK_URL="${WHATSAPP_WEBHOOK_URL:-http://host.docker.internal:3000/api/whatsapp/webhook}"

echo "=== Register instance webhook ==="
curl -s -X POST -H "apikey: $KEY" -H "Content-Type: application/json" \
  -d "{\"enabled\":true,\"url\":\"$WEBHOOK_URL\",\"webhookByEvents\":false,\"webhookBase64\":false,\"events\":[\"MESSAGES_UPSERT\",\"CONNECTION_UPDATE\"]}" \
  "$BASE/webhook/set/$INSTANCE"
echo

echo "=== Find webhook ==="
curl -s -H "apikey: $KEY" "$BASE/webhook/find/$INSTANCE"
echo

echo "=== Container -> Next.js webhook ==="
docker exec serbadigital-evolution-api wget -qO- "http://host.docker.internal:3000/api/whatsapp/webhook" 2>&1 || true
echo
