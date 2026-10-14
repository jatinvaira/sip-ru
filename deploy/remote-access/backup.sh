#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
OUT="${1:-/tmp/family-sip-backup-$(date +%Y%m%d).tar.gz.enc}"
PASS="${BACKUP_PASS:?Set BACKUP_PASS}"

tar -czf - \
  -C "$ROOT" \
  deploy/asterisk/data \
  services/calld/calld.db \
  2>/dev/null | openssl enc -aes-256-cbc -salt -pbkdf2 -pass "pass:$PASS" -out "$OUT"

echo "Wrote encrypted backup to $OUT"
