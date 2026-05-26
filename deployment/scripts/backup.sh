#!/usr/bin/env bash
set -euo pipefail

# ============================================================
#  Automated Backup Script
#  Cron: 0 3 * * * /opt/apps/scripts/backup.sh
#  Retains 14 days of backups.
# ============================================================

TIMESTAMP=$(date +%Y%m%d_%H%M%S)
RETENTION_DAYS=14

backup_pocketbase() {
  local NAME="$1"
  local SRC="/opt/data/${NAME}-pocketbase/pb_data"
  local DEST="/opt/backups/${NAME}"
  local FILE="${DEST}/${NAME}_${TIMESTAMP}.tar.gz"

  echo "[$(date)] Backing up $NAME PocketBase..."

  if [ ! -d "$SRC" ]; then
    echo "  WARNING: $SRC does not exist, skipping."
    return
  fi

  mkdir -p "$DEST"
  tar -czf "$FILE" -C "/opt/data/${NAME}-pocketbase" pb_data
  echo "  Saved: $FILE ($(du -sh "$FILE" | cut -f1))"

  # Cleanup old backups
  find "$DEST" -name "${NAME}_*.tar.gz" -mtime +${RETENTION_DAYS} -delete
  echo "  Cleaned backups older than ${RETENTION_DAYS} days."
}

echo "=========================================="
echo "  Backup started: $(date)"
echo "=========================================="

backup_pocketbase "ecommerce"
backup_pocketbase "erp"

echo ""
echo "Backup completed: $(date)"
echo "=========================================="
