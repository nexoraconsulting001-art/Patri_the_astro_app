#!/usr/bin/env bash
# CI only: puts a row in, backs up, restores into a second database and compares.
# Refuses to run on a server with real accounts.
set -euo pipefail
cd "$(dirname "$0")/.."
sql() { docker compose -p patri exec -T db psql -U patri -d "$1" -v ON_ERROR_STOP=1 -Atc "$2"; }
[ "$(sql patri 'SELECT count(*) FROM patri.users')" = 0 ] || { echo "this database has accounts; not testing here" >&2; exit 1; }
DIR="$(mktemp -d)"
sql patri "INSERT INTO patri.users (name, provider) VALUES ('Backup test', 'google')"
./deploy/backup-db.sh "$DIR"
FILE="$(ls "$DIR"/patri-*.dump.enc)"
if grep -aq 'Backup test' "$FILE"; then echo "the backup is readable without the key" >&2; exit 1; fi
./deploy/restore-db.sh "$FILE" patri_restore_test
[ "$(sql patri_restore_test 'SELECT name FROM patri.users')" = 'Backup test' ]
# Access rules come back with the data.
[ "$(sql patri_restore_test 'SET ROLE patri_app; SELECT count(*) FROM patri.users' | tail -1)" = 0 ]
echo "backup and restore work"
