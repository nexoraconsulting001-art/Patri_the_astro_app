#!/usr/bin/env bash
# Restores a backup into an EMPTY database and never touches the live one.
#   ./deploy/restore-db.sh BACKUP_FILE NAME     new database NAME on the server in DATABASE_URL
#   TARGET_URL=postgresql://... ./deploy/restore-db.sh BACKUP_FILE     another server, e.g. moving to Supabase
# Then point DATABASE_URL in .env at it and run: docker compose -p patri up -d engine
set -euo pipefail
cd "$(dirname "$0")/.."
FILE="${1:?usage: restore-db.sh BACKUP_FILE NAME}"
setting() { grep -E "^$1=" .env | tail -1 | cut -d= -f2-; }
PATRI_BACKUP_KEY="${PATRI_BACKUP_KEY:-$(setting PATRI_BACKUP_KEY)}"
DATABASE_URL="$(setting DATABASE_URL)"
export PATRI_BACKUP_KEY DATABASE_URL
pg() { docker run --rm -i --network patri_default -e DATABASE_URL -e TARGET_URL postgres:17-alpine "$@"; }

if [ -z "${TARGET_URL:-}" ]; then
  NAME="${2:?give the new database a name}"
  [[ "$NAME" =~ ^[a-z][a-z0-9_]*$ ]] || { echo "use small letters, digits and _ in the name" >&2; exit 1; }
  pg sh -c "psql \"\$DATABASE_URL\" -v ON_ERROR_STOP=1 -qc 'CREATE DATABASE $NAME'"
  TARGET_URL="${DATABASE_URL%/*}/$NAME"
fi
export TARGET_URL
# The role is not part of a database backup; a new server does not have it yet.
pg sh -c 'psql "$TARGET_URL" -v ON_ERROR_STOP=1 -q' <<'SQL'
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'patri_app') THEN CREATE ROLE patri_app NOLOGIN; END IF;
END $$;
GRANT patri_app TO CURRENT_USER;
SQL
openssl enc -d -aes-256-cbc -pbkdf2 -pass env:PATRI_BACKUP_KEY -in "$FILE" \
  | pg sh -c 'pg_restore --no-owner --exit-on-error --single-transaction --dbname="$TARGET_URL"'
pg sh -c 'psql "$TARGET_URL" -Atc "SELECT count(*) || '"' accounts restored'"' FROM patri.users"'
