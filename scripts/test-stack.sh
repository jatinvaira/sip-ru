#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BASE="${CALLD_URL:-http://127.0.0.1:8090}"
ADMIN_USER="${BOOTSTRAP_ADMIN_USER:-admin}"
ADMIN_PASS="${BOOTSTRAP_ADMIN_PASSWORD:-test-admin-pass}"

if [[ -n "${FAMILY_PBX_IP:-}" ]]; then
  echo "== SIP OPTIONS (family PBX at $FAMILY_PBX_IP) =="
  python3 <<PY
import socket
ip = "$FAMILY_PBX_IP"
msg = (
    f"OPTIONS sip:1001@{ip} SIP/2.0\r\n"
    "Via: SIP/2.0/UDP 127.0.0.1:5063;branch=z9hG4bKfamily\r\n"
    "Max-Forwards: 70\r\n"
    f"To: <sip:1001@{ip}>\r\n"
    "From: <sip:test@127.0.0.1>;tag=1\r\n"
    "Call-ID: family@127.0.0.1\r\n"
    "CSeq: 1 OPTIONS\r\n"
    "Contact: <sip:test@127.0.0.1:5063>\r\n"
    "Content-Length: 0\r\n\r\n"
).encode()
s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
s.settimeout(3)
try:
    s.sendto(msg, (ip, 5060))
    print(s.recv(4096).decode(errors="replace").split("\r\n")[0])
except Exception as e:
    print("family PBX probe failed:", e)
PY
fi

if [[ -n "${KNOWN_PBX_IP:-}" ]]; then
  echo "== SIP OPTIONS (known-good PBX) =="
  KNOWN_PBX_IP="$KNOWN_PBX_IP" KNOWN_PBX_EXT="${KNOWN_PBX_EXT:-1001}" python3 <<'PY'
import os, socket
ip = os.environ["KNOWN_PBX_IP"]
ext = os.environ["KNOWN_PBX_EXT"]
msg = (
    f"OPTIONS sip:{ext}@{ip} SIP/2.0\r\n"
    "Via: SIP/2.0/UDP 127.0.0.1:5062;branch=z9hG4bKtest\r\n"
    "Max-Forwards: 70\r\n"
    f"To: <sip:{ext}@{ip}>\r\n"
    "From: <sip:test@127.0.0.1>;tag=1\r\n"
    "Call-ID: test@127.0.0.1\r\n"
    "CSeq: 1 OPTIONS\r\n"
    "Contact: <sip:test@127.0.0.1:5062>\r\n"
    "Content-Length: 0\r\n\r\n"
).encode()
s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
s.settimeout(3)
s.sendto(msg, (ip, 5060))
print(s.recv(4096).decode(errors="replace").split("\r\n")[0])
PY
fi

echo "== calld health =="
curl -sf "$BASE/health" | python3 -m json.tool

echo "== calld login =="
TOKEN=$(curl -sf -X POST "$BASE/api/v1/auth/login" \
  -H 'Content-Type: application/json' \
  -d "{\"username\":\"$ADMIN_USER\",\"password\":\"$ADMIN_PASS\"}" \
  | python3 -c "import json,sys; print(json.load(sys.stdin)['token'])")

echo "== contacts =="
curl -sf -H "Authorization: Bearer $TOKEN" "$BASE/api/v1/contacts" | python3 -m json.tool

echo "== provision ext 1003 (idempotent may 409) =="
curl -sf -X POST -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"id":"1003","display_name":"Test Three"}' "$BASE/api/v1/extensions" || true

echo "== realtime check =="
python3 -c "import sqlite3; c=sqlite3.connect('$ROOT/deploy/asterisk/data/realtime.sqlite3'); print('1003 endpoint:', c.execute(\"select id from ps_endpoints where id='1003'\").fetchone())"

echo "OK"
