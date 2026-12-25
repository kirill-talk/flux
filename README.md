# Flux

Monitoring and analytics for a **Luxpower hybrid inverter** and **battery storage system**: live energy flow, power balance and inverter efficiency, battery state of charge and health, outage schedule, load history, runtime autonomy, and up to 90 telemetry parameters.

The battery bank can have a different number of packs, capacity, and brand.

Flux ships as a **PWA** with remote UI updates and a **single Android app** (`MainActivity` hosting the same PWA in a fullscreen WebView plus a native home-screen widget).

## Environments

Domains and upstream URLs are configured through environment variables (`.env`, never committed). All deployment-specific values in the table below are placeholders.

| Environment | Address | Purpose |
| :--- | :--- | :--- |
| **Cloud Prod** | `<prod-domain>` (`PROD_PUBLIC_URL`) | Always-on VPS. Hosts the PWA and Prod backend + SQLite. Receives live dongle data from Home Dev via a Cloudflare Tunnel; falls back to Luxpower Cloud if Home Dev or the tunnel is unreachable. Accumulates its own history in SQLite and backfills daily tables from the cloud. |
| **Home Dev (local server)** | `<home-domain>` (`APP_DOMAIN`, via Traefik + Cloudflare Tunnel) and `http://<LAN-IP>:3001` on the local network | Polls the inverter dongle directly over LAN (`Modbus 0x04`, strictly read-only) every 15 seconds and writes to SQLite. Serves the app inside the LAN **even without internet access**. |
| **Cloud fallback proxy** | `https://<worker-name>.<account>.workers.dev/api` | Optional Cloudflare Worker (`cloudflare-worker/worker.js`) used as a cloud API proxy. |

## Data Sources & Status Badges

- **`LAN` badge** means the app is receiving fresh data from the physical dongle (`source === 'dongle'`) — either directly over LAN or relayed through Home Dev and the tunnel. **`CLOUD`** means data comes from Luxpower Cloud. If both are unreachable, the last cached snapshot is shown with its timestamp.
- **Grid / battery runtime timer** counts from the last power-source switch (`powerSource.sinceTs` in SQLite) and **does not reset at 00:00** or on container restarts.
- **PV (solar)** is optional: when no PV array is connected, the Solar block shows `0 W` and consumption charts are built from the `Load / Charge / Inv` and `Grid / Discharge` series plus the `SOC` line.

## Authentication & Privacy

- **Public (no sign-in)**: public `Overview` (current power flows, SOC, voltages, inverter mode, upcoming planned outages, and current source timer) and public `GET /api/schedule`.
- **Guest access** (separate "Guest access" block in the sign-in dialog — guest password only, no Luxpower account needed): creates a `viewer` session configured via `FLUX_VIEWER_PASSWORD` in the server `.env`. Opens `Consumption`, `Uptime`, `Diagnostics`, and live data, but **does not** grant access to `Logs` (90 parameters) or CSV export (`/api/telemetry/table` and `/export.csv` return `403` for the `viewer` role, with brute-force protection).
- **Owner sign-in** (Luxpower account credentials): full access — `Consumption`, `Uptime`, `Diagnostics`, `Logs` (load history, exact switch intervals, 90 parameters, CSV export, `7D/30D/Custom` periods).
- Sessions are stored server-side and referenced by an `HttpOnly` cookie `flux_session`. Luxpower cookies are never stored in browser `localStorage`. Access control never relies on the `Origin` header. Public responses never expose serial numbers, account/plant identifiers, or dongle/tunnel network details.

## Android: Single App (WebView PWA + Widget)

- `applicationId`: `com.flux.app`, located in `android/`.
- The app icon opens a fullscreen WebView (`MainActivity`) pointing to `BuildConfig.FLUX_BASE_URL` (set via `PROD_PUBLIC_URL` in `.env` during `./scripts/build-apk.sh`, or `flux.baseUrl` in gitignored `android/local.properties`) — the UI updates remotely with every PWA deploy, so reinstalling the APK is unnecessary. Sessions are kept in the app's `CookieManager`; if the network is unavailable on launch, a retry button is shown instead of a stuck loading screen.
- The widget (4×1 / 4×2) updates natively via WorkManager independently of the open app window. It shows SOC with a mini-bar, ETA, grid status, last sample time, grid-restore estimate, and a 24-hour schedule strip with a current-time marker. Tapping areas open the corresponding PWA tabs inside the app.
- Widget settings (account, proxy server or direct Luxpower mode, outage queue and schedule source, refresh interval) open when adding the widget or via Android's widget settings. Outage source URLs for direct schedule fetching are injected at build time from `OUTAGE_YASNO_URL` / `OUTAGE_MIRROR_URL` (or configured via custom URL in widget settings).

## Local Build & Deployment (no GitHub Actions)

GitHub Actions are not used. All scripts run from the repository root:

```bash
# Checks: <=400-line file size limit, unit tests, PWA build
npm run verify

# Build a signed release APK locally (rootless JDK 17 + SDK in ~/android-dev)
# Creates the release keystore once, syncs .env URLs to local.properties,
# generates assetlinks.json, runs tests
./scripts/build-apk.sh

# Publish APK and assetlinks.json to Cloud Prod
./scripts/publish-apk.sh

# Rebuild the local Home Dev container
./scripts/deploy-dev.sh

# Deploy to Cloud Prod (PROD_SSH env var or SSH alias)
PROD_SSH=<ssh-alias> ./scripts/deploy-prod.sh
```

Environment variables are documented in `.env.example`. One-time Cloudflare Zero Trust ingress setup (Public Hostname `<home-domain>` → `http://traefik:80` and `<prod-domain>` → `http://flux-app:3001`) and detailed setup steps are in [`docs/deploy-runbook.md`](docs/deploy-runbook.md).

## Documentation

- `AGENTS.md` — critical invariants, commands, and task routing table for LLM agents.
- `docs/ai-codebase-map.md` — compact map of backend, frontend, and Android modules.
- `docs/token-workflow.md` — reading and output guidelines for LLMs.
- `docs/deploy-runbook.md` — detailed deployment, tunnels, and APK signing runbook.
