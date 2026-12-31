#!/usr/bin/env bash
# Prepares .env for accounts with the database on this server. Safe to run again:
# it only adds settings that are missing and never changes or prints a secret.
#   ./deploy/setup-accounts.sh https://the-site-address
# For a hosted Postgres instead, put its DATABASE_URL in .env before running this.
set -euo pipefail
cd "$(dirname "$0")/.."
SITE="${1:?usage: setup-accounts.sh https://the-site-address}"

umask 077
touch .env
chmod 600 .env
has() { grep -qE "^$1=.+" .env; }
add() { has "$1" || { sed -i "/^$1=\$/d" .env; printf '%s=%s\n' "$1" "$2" >> .env; echo "added $1"; }; }

[ -z "$(tail -c1 .env)" ] || echo >> .env
add EXPO_PUBLIC_ACCOUNTS true
add PATRI_BASE_URL "${SITE%/}"
add PATRI_BACKUP_KEY "$(openssl rand -hex 32)"
if ! has DATABASE_URL; then
  add COMPOSE_PROFILES db
  add PATRI_DB_PASSWORD "$(openssl rand -hex 24)"
  add DATABASE_URL "postgresql://patri:$(grep -E '^PATRI_DB_PASSWORD=' .env | cut -d= -f2-)@db:5432/patri"
fi
for key in GOOGLE_CLIENT_ID GOOGLE_CLIENT_SECRET; do
  has "$key" || echo "still needed in .env: $key"
done
echo "Keep a copy of PATRI_BACKUP_KEY away from this server: backups cannot be opened without it."
