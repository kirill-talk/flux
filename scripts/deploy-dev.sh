#!/usr/bin/env bash
# Rebuilds and restarts local Home Dev Docker container (recreates it so .env changes apply).
set -euo pipefail
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

npm run check-sizes
npm test

docker compose down
docker compose up -d --build

echo "Waiting for Home Dev health endpoint..."
for i in $(seq 1 30); do
  if curl -fsS http://127.0.0.1:3001/api/health >/dev/null 2>&1; then
    echo "Home Dev is healthy on :3001"
    exit 0
  fi
  sleep 2
done
echo "ERROR: Home Dev failed health check after restart" >&2
docker compose logs --tail 30 app >&2
exit 1
