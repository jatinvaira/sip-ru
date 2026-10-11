#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ADB="${ROOT}/.tools/platform-tools/adb"
FLUTTER="${ROOT}/.tools/flutter/bin/flutter"
export PATH="${ROOT}/.tools/platform-tools:${ROOT}/.tools/flutter/bin:$PATH"

if [[ ! -x "$ADB" ]]; then
  echo "Run: curl -fsSL https://dl.google.com/android/repository/platform-tools-latest-linux.zip | funzip - | ..."
  echo "Or install adb and set ADB in PATH."
  ADB=adb
fi

echo "== USB devices =="
"$ADB" devices -l

if "$ADB" devices | grep -q unauthorized; then
  echo "On the phone: unlock screen and tap Allow USB debugging."
  exit 1
fi

if [[ ! -x "$FLUTTER" ]]; then
  FLUTTER=flutter
fi

cd "${ROOT}/apps/phone"
if [[ ! -d android ]]; then
  "$FLUTTER" create . --project-name family_sip_phone --platforms=android
fi

echo "== Port forward calld 8090 to device localhost =="
"$ADB" reverse tcp:8090 tcp:8090 || true

"$FLUTTER" pub get
"$FLUTTER" build apk --debug
"$ADB" install -r build/app/outputs/flutter-apk/app-debug.apk
"$ADB" shell am start -n com.example.family_sip_phone/.MainActivity
