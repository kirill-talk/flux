# Runbook: Deploying Flux, Cloudflare Tunnels, and APK (no GitHub Actions)

All deployment-specific values (domains, SSH target, VPS address, outage source URLs) are supplied via environment variables or local untracked files — never committed.

## 1. Topology

- **Cloud Prod**: VPS reachable via SSH alias configured in `PROD_SSH` (or `~/.ssh/config`). On the VPS: `/opt/flux` project directory owned by the SSH user, Docker, and external HTTPS terminated by a `cloudflared` tunnel connector container (remotely managed Cloudflare tunnel). The tunnel attaches to an external Docker network shared with `flux-app`.
- **Home Dev**: home machine running WSL, this repository checkout, Docker container `flux-dev`, Traefik (external `web` network), and a local `cloudflared` container (token stored in an external `.env` outside this repo). The Luxpower dongle is reachable on the LAN via `LUX_DONGLE_HOST` over TCP `8000`.

## 2. Public Hostname setup in Cloudflare (one-time)

Tunnels run with `TUNNEL_TOKEN` and fetch ingress rules from the Cloudflare dashboard (a run token cannot modify ingress via API). Add two records in **Zero Trust → Networks → Tunnels → Public Hostname**:

| Domain | Tunnel | Service URL | Notes |
| :--- | :--- | :--- | :--- |
| `<home-domain>` (`APP_DOMAIN`) | Home tunnel | `http://traefik:80` | HTTP public hostname. Traefik forwards requests with `Host: <home-domain>` to `flux-dev:3001` (matched by the `Host(\`${APP_DOMAIN}\`)` router label in `compose.yaml`). DNS CNAME is created automatically by the dashboard. |
| `<prod-domain>` (`PROD_PUBLIC_URL`) | VPS tunnel | `http://flux-app:3001` | HTTP public hostname. `flux-app` is attached to the shared external Docker network, so `cloudflared` on the VPS reaches it by container name. |

Before adding a record, Cloudflare serves its own `404 page not found` — that is expected. Verify after adding:
`curl -s https://<home-domain>/api/health` and `curl -s https://<prod-domain>/api/health` should both return `{"ok":true,...}`.

## 3. Home Dev deployment (local)

Set `APP_DOMAIN`, `LUX_DONGLE_HOST`, `LUX_DONGLE_SN`, `LUX_INVERTER_SN`, `RELAY_TOKEN`, `OUTAGE_GROUP`, and `OUTAGE_YASNO_URL` / `OUTAGE_MIRROR_URL` in local `.env` (see `.env.example`), then run:

```bash
./scripts/deploy-dev.sh
```

The script runs `check-sizes` + unit tests, runs `docker compose down` and `docker compose up -d --build`, and waits for `/api/health` on `:3001`. SQLite lives in the named volume `flux_flux-dev-data` — recreating the container preserves history and the `since_ts` timer.

When home internet is down, the PWA and API can be opened via Home Dev's LAN address (`http://<LAN-IP>:3001` or local DNS name): frontend and `/api` share one origin, and the dongle is polled directly over LAN without cloud access.

## 4. Cloud Prod deployment

Set `PROD_PUBLIC_URL` (public `https://<prod-domain>`), `HOME_DONGLE_UPSTREAM_URL` (`https://<home-domain>`), and `PROD_SSH` (SSH alias or `user@host`) in local `.env` (or export `PROD_SSH` in the shell):

```bash
./scripts/deploy-prod.sh              # runs local check-sizes + npm test first
./scripts/deploy-prod.sh --skip-verify # quick re-deploy when checks already passed
```

What the script does:
1. Creates `/opt/flux` (and `/opt/flux/downloads`) on the VPS via SSH (`PROD_SSH`, `PROD_DIR` overridable via env).
2. If `.env` does not exist yet on the VPS, generates it from local `.env` (`LUX_ACCOUNT`, `LUX_PASSWORD`, `RELAY_TOKEN`, `PROD_PUBLIC_URL`, `HOME_DONGLE_UPSTREAM_URL`, etc.) with `FLUX_ROLE=prod` and permissions `600`. Secrets are piped over SSH stdin and never appear in command lines or logs.
3. Syncs non-secret schedule and public URL settings (`OUTAGE_GROUP`, `OUTAGE_YASNO_URL`, `OUTAGE_MIRROR_URL`, `PROD_PUBLIC_URL`, `HOME_DONGLE_UPSTREAM_URL`) from local `.env` into the existing Prod `.env`, leaving other Prod secrets untouched.
4. Cleanly syncs `server/`, `shared/`, `src/`, `client/` via `tar | ssh` (does not touch `.env` or the database).
5. Runs `docker compose -f compose.prod.yaml up -d --build` on the VPS and checks health on `127.0.0.1:3002` (published on loopback only).

Local Home Dev `.env` and Prod `.env` share the same `RELAY_TOKEN` — without matching tokens, relay endpoints return `404`.

## 5. Building and publishing the Android APK

JDK 17 and Android SDK 34 are installed locally under `~/android-dev/` (rootless). GitHub Actions are not used.

Before building, set `PROD_PUBLIC_URL` (used for WebView `BASE_URL` and default proxy API URL) and `OUTAGE_YASNO_URL` / `OUTAGE_MIRROR_URL` (optional YASNO schedule endpoints for the widget's direct schedule mode) in local `.env`. `scripts/build-apk.sh` writes them into gitignored `android/local.properties` (`flux.baseUrl`, `flux.yasnoUrl`, `flux.mirrorUrl`). You can also edit `android/local.properties` directly.

```bash
./scripts/build-apk.sh     # creates android/flux-release.keystore + keystore.properties on first run (gitignored!)
./scripts/publish-apk.sh   # builds and uploads APK + assetlinks.json to Cloud Prod
```

- **Important**: back up `android/flux-release.keystore` and `android/keystore.properties` somewhere safe outside the repository. Changing the key breaks TWA/WebView Digital Asset Links — if the key ever changes, regenerate and upload `assetlinks.json`.
- The script writes `assetlinks.json` with package `com.flux.app` and the certificate SHA-256 fingerprint. On Home Dev it is bind-mounted into the container (`./assetlinks.json:/app/assetlinks.json:ro`); on Prod `publish-apk.sh` copies it to `/opt/flux/assetlinks.json`. The route reads the file on each request — no container restart needed.
- APK download URL: `https://<prod-domain>/downloads/flux.apk` (also linked in `SettingsModal` via the account icon). On first install with a new `applicationId` (`com.flux.app`), remove any legacy widget app, add the **Flux** widget to the home screen, and enter Luxpower login/password once in its settings.
