#!/bin/bash
# Nightly PostgreSQL backup: compressed dump into /var/backups/yondo, keeps the last 14 days.
# Run from this folder (cron example in README.md). A copy that lives only on this server is NOT a backup:
# also copy /var/backups/yondo to another place (your computer, object storage) regularly.
set -euo pipefail
umask 077
cd "$(dirname "$0")"
backup_dir=${YONDO_BACKUP_DIR:-/var/backups/yondo}
mkdir -p -- "$backup_dir"
file="$backup_dir/yondo-$(date +%F).sql.gz"
tmp=$(mktemp -- "$backup_dir/.yondo-dump.XXXXXXXX")
trap 'rm -f -- "$tmp"' EXIT
trap 'exit 1' HUP INT TERM
docker compose exec -T postgres pg_dump -U yondo --no-owner yondo | gzip > "$tmp"
gzip -t -- "$tmp"
mv -f -- "$tmp" "$file"
find "$backup_dir" -type f -name 'yondo-*.sql.gz' -mtime +14 -delete
echo "backup ok: $file"
