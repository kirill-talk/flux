#!/usr/bin/env bash
# Deploys Flux backend + PWA to Prod VPS over SSH and builds Docker image there.
# No GitHub Actions involved. Usage: ./scripts/deploy-prod.sh [--skip-verify]
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PROD_SSH="${PROD_SSH:-$(grep -E '^PROD_SSH=' "$ROOT_DIR/.env" 2>/dev/null | tail -n1 | cut -d= -f2- || true)}"
: "${PROD_SSH:?Set PROD_SSH env var or PROD_SSH in .env}"
PROD_DIR="${PROD_DIR:-/opt/flux}"

cd "$ROOT_DIR"
if [ "${1:-}" != "--skip-verify" ]; then
  npm run check-sizes
  npm test
fi

echo "Preparing $PROD_DIR on $PROD_SSH..."
ssh "$PROD_SSH" "sudo -n mkdir -p '$PROD_DIR/downloads' && sudo -n chown -R \$(id -un):\$(id -gn) '$PROD_DIR'"

# Create initial Prod .env from local secrets if Prod does not have one yet (never prints secrets)
if ! ssh "$PROD_SSH" "test -f '$PROD_DIR/.env'"; then
  echo "Creating initial .env on Prod VPS..."
  node --input-type=module -e '
import fs from "node:fs";
const env = Object.fromEntries(fs.readFileSync(".env", "utf8").split(/\r?\n/)
  .filter(l => l && !l.startsWith("#") && l.includes("="))
  .map(l => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1)]; }));
const prodUrl = (env.PROD_PUBLIC_URL || "").replace(/\/+$/, "");
const out = {
  FLUX_ROLE: "prod", PORT: "3001",
  LUX_BASE_URL: env.LUX_BASE_URL || "https://eu.luxpowertek.com",
  LUX_ACCOUNT: env.LUX_ACCOUNT || "", LUX_PASSWORD: env.LUX_PASSWORD || "",
  LUX_INVERTER_SN: env.LUX_INVERTER_SN || "",
  APP_DOMAIN: prodUrl ? prodUrl.replace(/^https?:\/\//, "") : "",
  PROD_PUBLIC_URL: prodUrl,
  HOME_DONGLE_UPSTREAM_URL: env.HOME_DONGLE_UPSTREAM_URL || "",
  RELAY_TOKEN: env.RELAY_TOKEN || "",
  OUTAGE_GROUP: env.OUTAGE_GROUP || "",
  OUTAGE_YASNO_URL: env.OUTAGE_YASNO_URL || "",
  OUTAGE_MIRROR_URL: env.OUTAGE_MIRROR_URL || "",
  CORS_ORIGINS: prodUrl
};
process.stdout.write(Object.entries(out).map(([k, v]) => `${k}=${v}`).join("\n") + "\n");
' | ssh "$PROD_SSH" "cat > '$PROD_DIR/.env' && chmod 600 '$PROD_DIR/.env'"
fi

# Keep non-secret schedule & public URL settings in sync from local .env (never overwrites other Prod secrets)
for key in OUTAGE_GROUP OUTAGE_YASNO_URL OUTAGE_MIRROR_URL PROD_PUBLIC_URL HOME_DONGLE_UPSTREAM_URL; do
  val="$(grep -E "^${key}=" .env | tail -n1 | cut -d= -f2- || true)"
  if [ -n "$val" ]; then
    ssh "$PROD_SSH" "sed -i '/^${key}=/d' '$PROD_DIR/.env' && printf '%s\n' '${key}=${val}' >> '$PROD_DIR/.env'"
  fi
done

echo "Syncing source tree (clean sync of server/, shared/, src/, client/)..."
ssh "$PROD_SSH" "rm -rf '$PROD_DIR/server' '$PROD_DIR/shared' '$PROD_DIR/src' '$PROD_DIR/client'"
tar --exclude='node_modules' --exclude='dist' -cf - \
  package.json package-lock.json server.js server shared src client Dockerfile compose.prod.yaml assetlinks.json \
  | ssh "$PROD_SSH" "tar -xf - -C '$PROD_DIR'"

echo "Building and recreating Prod container on Prod VPS..."
ssh "$PROD_SSH" "cd '$PROD_DIR' && docker compose -f compose.prod.yaml up -d --build"

echo "Checking Prod health via loopback :3002..."
for i in $(seq 1 30); do
  if ssh "$PROD_SSH" "curl -fsS http://127.0.0.1:3002/api/health" >/dev/null 2>&1; then
    echo "Prod VPS healthy on 127.0.0.1:3002 (reachable as http://flux-app:3001 inside aether_default network)"
    exit 0
  fi
  sleep 3
done
ssh "$PROD_SSH" "cd '$PROD_DIR' && docker compose -f compose.prod.yaml logs --tail 30 app" >&2
exit 1
