#!/usr/bin/env bash
set -euo pipefail
KEY="${WHATSAPP_BRIDGE_API_KEY:-serbadigital-local-bridge-key}"
BASE="${WHATSAPP_BRIDGE_URL:-http://127.0.0.1:8080}"
INSTANCE="${WHATSAPP_INSTANCE_NAME:-serbadigital}"

echo "=== connectionState ==="
curl -s -H "apikey: $KEY" "$BASE/instance/connectionState/$INSTANCE" | jq . 2>/dev/null || curl -s -H "apikey: $KEY" "$BASE/instance/connectionState/$INSTANCE"
echo
echo "=== connect ==="
curl -s -H "apikey: $KEY" "$BASE/instance/connect/$INSTANCE" | jq . 2>/dev/null || curl -s -H "apikey: $KEY" "$BASE/instance/connect/$INSTANCE"
echo
echo "=== fetchInstances ==="
curl -s -H "apikey: $KEY" "$BASE/instance/fetchInstances" | jq . 2>/dev/null || curl -s -H "apikey: $KEY" "$BASE/instance/fetchInstances"
