#!/usr/bin/env bash
set -euo pipefail

# Automated compressed PostgreSQL backup for HomePulse (keeps last 7 daily backups).
BACKUP_DIR="${BACKUP_DIR:-/opt/homepulse/backups}"
CONTAINER_NAME="${POSTGRES_CONTAINER:-homepulse-postgres}"
DB_USER="${POSTGRES_USER:-homepulse}"
DB_NAME="${POSTGRES_DB:-homepulse}"
RETENTION_DAYS="${RETENTION_DAYS:-7}"

mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"

STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
TMP_FILE="${BACKUP_DIR}/homepulse_${STAMP}.sql.gz.tmp"
OUT_FILE="${BACKUP_DIR}/homepulse_${STAMP}.sql.gz"

docker exec "$CONTAINER_NAME" pg_dump -U "$DB_USER" -d "$DB_NAME" --no-owner --no-privileges \
  | gzip -9 > "$TMP_FILE"

gzip -t "$TMP_FILE"
chmod 600 "$TMP_FILE"
mv "$TMP_FILE" "$OUT_FILE"

find "$BACKUP_DIR" -type f -name 'homepulse_*.sql.gz' -mtime "+${RETENTION_DAYS}" -delete

echo "[$(date -u +%Y-%m-%dT%H:%M:%SZ)] Backup OK: ${OUT_FILE} ($(du -h "$OUT_FILE" | cut -f1))"
