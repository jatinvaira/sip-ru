#!/usr/bin/env bash
set -euo pipefail

ARCHIVE="${1:?Usage: BACKUP_PASS=... restore.sh backup.tar.gz.enc}"
PASS="${BACKUP_PASS:?Set BACKUP_PASS}"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
TMP="$(mktemp -d)"

openssl enc -d -aes-256-cbc -pbkdf2 -pass "pass:$PASS" -in "$ARCHIVE" | tar -xzf - -C "$TMP"

cp -a "$TMP/deploy/asterisk/data/." "$ROOT/deploy/asterisk/data/"
cp -a "$TMP/services/calld/calld.db" "$ROOT/services/calld/calld.db"

rm -rf "$TMP"
echo "Restore complete. Restart Asterisk and calld."
