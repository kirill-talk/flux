#!/usr/bin/env bash
# Publishes locally built signed APK and assetlinks.json to Amsterdam Prod (/downloads).
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PROD_SSH="${PROD_SSH:-aether-prod}"
PROD_DIR="${PROD_DIR:-/opt/flux}"

"$ROOT_DIR/scripts/build-apk.sh"

echo "Uploading APK, version metadata and assetlinks.json to $PROD_SSH..."
ssh "$PROD_SSH" "mkdir -p '$PROD_DIR/downloads'"
scp "$ROOT_DIR/downloads/flux.apk" "$ROOT_DIR/downloads/version.json" "$PROD_SSH:$PROD_DIR/downloads/"
scp "$ROOT_DIR/assetlinks.json" "$PROD_SSH:$PROD_DIR/assetlinks.json"

echo "Published. Verify URLs:"
curl -fsS "https://flux.kidev.uk/.well-known/assetlinks.json" || true
echo
echo "APK download URL: https://flux.kidev.uk/downloads/flux.apk"
