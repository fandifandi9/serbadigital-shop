#!/usr/bin/env bash
set -euo pipefail

# ============================================================
#  Basic Health Monitor
#  Cron: */5 * * * * /opt/apps/scripts/monitor.sh
#  Checks all containers and restarts if unhealthy.
# ============================================================

LOG="/opt/logs/monitor.log"

check_container() {
  local NAME="$1"
  local STATUS
  STATUS=$(docker inspect --format='{{.State.Health.Status}}' "$NAME" 2>/dev/null || echo "missing")

  if [ "$STATUS" = "healthy" ]; then
    return 0
  elif [ "$STATUS" = "missing" ]; then
    echo "[$(date)] ALERT: Container $NAME not found!" >> "$LOG"
    return 1
  else
    echo "[$(date)] WARN: Container $NAME is $STATUS — restarting..." >> "$LOG"
    docker restart "$NAME" >> "$LOG" 2>&1
    return 1
  fi
}

ERRORS=0

for CONTAINER in nginx-proxy ecom-pocketbase ecom-app erp-pocketbase erp-app; do
  if ! check_container "$CONTAINER"; then
    ERRORS=$((ERRORS + 1))
  fi
done

if [ "$ERRORS" -gt 0 ]; then
  echo "[$(date)] Monitor found $ERRORS issue(s). Check $LOG" >> "$LOG"
fi
