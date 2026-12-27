#!/usr/bin/env bash
# Encrypted backup of the accounts database, for a nightly cron. Works for the
# "db" service and for a hosted Postgres: it follows DATABASE_URL in .env.
#   ./deploy/backup-db.sh [folder]      default: ~/patri-backups
# Keeps 14 days, so a deleted account is gone from the backups after 14 days too.
set -euo pipefail
cd "$(dirname "$0")/.."
DIR="${1:-$HOME/patri-backups}"
KEEP_DAYS=14
setting() { grep -E "^$1=" .env | tail -1 | cut -d= -f2-; }
DATABASE_URL="$(setting DATABASE_URL)"
PATRI_BACKUP_KEY="$(setting PATRI_BACKUP_KEY)"
[ -n "$DATABASE_URL" ] && [ -n "$PATRI_BACKUP_KEY" ] || { echo "DATABASE_URL and PATRI_BACKUP_KEY must be set in .env" >&2; exit 1; }
export DATABASE_URL PATRI_BACKUP_KEY

umask 077
mkdir -p "$DIR"
OUT="$DIR/patri-$(date -u +%Y%m%dT%H%M%SZ).dump.enc"
trap 'rm -f "$OUT.part"' EXIT
pg() { docker run --rm -i --network patri_default -e DATABASE_URL postgres:17-alpine "$@"; }

pg sh -c 'pg_dump --format=custom --schema=patri "$DATABASE_URL"' \
  | openssl enc -aes-256-cbc -pbkdf2 -salt -pass env:PATRI_BACKUP_KEY -out "$OUT.part"
# A backup counts only if it opens again and lists the accounts table.
openssl enc -d -aes-256-cbc -pbkdf2 -pass env:PATRI_BACKUP_KEY -in "$OUT.part" | pg pg_restore --list | grep 'TABLE DATA patri users' >/dev/null
mv "$OUT.part" "$OUT"
find "$DIR" -maxdepth 1 -name 'patri-*.dump.enc' -mtime "+$KEEP_DAYS" -delete
echo "backup ok: $OUT ($(wc -c < "$OUT") bytes)"
