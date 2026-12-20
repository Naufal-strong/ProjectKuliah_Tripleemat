#!/usr/bin/env bash
set -euo pipefail

# Skrip Backup Terenkripsi Tripleemat Security Assessor
# Hanya menggunakan public key age di VM (/etc/tripleemat/backup-recipients.txt)
# Private key (backup-key.txt) TIDAK disimpan di VM.

TS=$(date +%Y%m%d-%H%M)
BACKUP_DIR="/srv/backup"
RECIPIENTS_FILE="/etc/tripleemat/backup-recipients.txt"

mkdir -p "$BACKUP_DIR"

docker compose exec -T db pg_dump -U app_owner -Fc produk \
  | age -R "$RECIPIENTS_FILE" \
  > "${BACKUP_DIR}/tripleemat-${TS}.dump.age"

# Retensi 14 hari
find "$BACKUP_DIR" -name "tripleemat-*.dump.age" -mtime +14 -delete
echo "Backup selesai: ${BACKUP_DIR}/tripleemat-${TS}.dump.age"
