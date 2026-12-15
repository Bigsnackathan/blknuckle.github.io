#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
KEYSTORE="${1:-}"
KEY_ALIAS="${2:-blacktop-knuckles}"
KEYSTORE_PASSWORD="${KEYSTORE_PASSWORD:-}"
KEY_PASSWORD="${KEY_PASSWORD:-$KEYSTORE_PASSWORD}"
WORK_DIR="$(mktemp -d)"
trap 'rm -rf "$WORK_DIR"' EXIT

if [[ -z "$KEYSTORE" || -z "$KEYSTORE_PASSWORD" ]]; then
  echo "Usage: KEYSTORE_PASSWORD=... scripts/rebuild-blacktop-apk.sh /path/to/release.jks [alias]" >&2
  exit 2
fi

cp -a "$ROOT_DIR/android/twa" "$WORK_DIR/twa"
apktool b "$WORK_DIR/twa" -o "$WORK_DIR/unsigned.apk"
zipalign -f 4 "$WORK_DIR/unsigned.apk" "$WORK_DIR/aligned.apk"
apksigner sign \
  --ks "$KEYSTORE" \
  --ks-key-alias "$KEY_ALIAS" \
  --ks-pass "pass:$KEYSTORE_PASSWORD" \
  --key-pass "pass:$KEY_PASSWORD" \
  --v4-signing-enabled false \
  --out "$ROOT_DIR/blacktop-knuckles-quest.apk" \
  "$WORK_DIR/aligned.apk"
apksigner verify --verbose "$ROOT_DIR/blacktop-knuckles-quest.apk"
rm -f "$ROOT_DIR/blacktop-knuckles-quest.zip"
zip -j -q "$ROOT_DIR/blacktop-knuckles-quest.zip" "$ROOT_DIR/blacktop-knuckles-quest.apk"
