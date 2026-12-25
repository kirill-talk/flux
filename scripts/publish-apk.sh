#!/usr/bin/env bash
# Publishes locally built signed APK and assetlinks.json to Prod VPS (/downloads).
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PROD_SSH="${PROD_SSH:-$(grep -E '^PROD_SSH=' "$ROOT_DIR/.env" 2>/dev/null | tail -n1 | cut -d= -f2- || true)}"
: "${PROD_SSH:?Set PROD_SSH env var or PROD_SSH in .env}"
PROD_DIR="${PROD_DIR:-/opt/flux}"

"$ROOT_DIR/scripts/build-apk.sh"

echo "Uploading APK, version metadata and assetlinks.json to $PROD_SSH..."
ssh "$PROD_SSH" "mkdir -p '$PROD_DIR/downloads'"
scp "$ROOT_DIR/downloads/flux.apk" "$ROOT_DIR/downloads/version.json" "$PROD_SSH:$PROD_DIR/downloads/"
scp "$ROOT_DIR/assetlinks.json" "$PROD_SSH:$PROD_DIR/assetlinks.json"

PROD_PUBLIC_URL="${PROD_PUBLIC_URL:-$(grep -E '^PROD_PUBLIC_URL=' "$ROOT_DIR/.env" 2>/dev/null | tail -n1 | cut -d= -f2- || true)}"
PROD_PUBLIC_URL="${PROD_PUBLIC_URL%/}"
if [ -n "$PROD_PUBLIC_URL" ]; then
  echo "Published. Verify URLs:"
  curl -fsS "$PROD_PUBLIC_URL/.well-known/assetlinks.json" || true
  echo
  echo "APK download URL: $PROD_PUBLIC_URL/downloads/flux.apk"
fi
