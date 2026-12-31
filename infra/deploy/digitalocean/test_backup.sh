#!/bin/bash
# Run without Docker, PostgreSQL or access to the host backup directory.
set -euo pipefail
script=$(cd "$(dirname "$0")" && pwd)/backup.sh
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
mkdir -p "$work/bin" "$work/backups"
export PATH="$work/bin:$PATH" YONDO_BACKUP_DIR="$work/backups"
cat > "$work/bin/docker" <<'STUB'
#!/bin/sh
printf 'SELECT 1;\n'
exit "$TEST_DUMP_STATUS"
STUB
chmod +x "$work/bin/docker"
today="$work/backups/yondo-$(date +%F).sql.gz"
older="$work/backups/yondo-2000-01-01.sql.gz"
printf 'previous complete dump\n' | gzip > "$today"
cp "$today" "$work/original.gz"
cp "$today" "$older"
touch -d '30 days ago' "$older"

status=0
TEST_DUMP_STATUS=7 bash "$script" || status=$?
test "$status" -eq 7
cmp "$today" "$work/original.gz"
test -f "$older"
test -z "$(find "$work/backups" -name '.yondo-dump.*' -print)"
echo 'PASS failed dump preserves the final file and skips retention'

TEST_DUMP_STATUS=0 bash "$script"
printf 'SELECT 1;\n' > "$work/expected.sql"
gzip -dc "$today" | cmp - "$work/expected.sql"
test ! -e "$older"
echo 'PASS completed dump is readable and expires the old backup'
