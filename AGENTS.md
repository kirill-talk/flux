# AGENTS.md — Flux

**Flux** monitors a **Luxpower hybrid inverter** and a **battery storage system** (battery brand, pack count, and capacity may vary). PV panels are optional (reported as `0 W` when not connected).

**Stack**: Node.js 22 (Express 5, **ESM**) + `better-sqlite3` (WAL), React 18 + Vite 5 + Tailwind + TanStack Query + HashRouter (`client/`), PWA (`vite-plugin-pwa`), Android (`android/`, Kotlin — single WebView PWA + widget app, `applicationId com.flux.app`).

---

## Critical invariants

1. **Dongle is strictly Read-Only (`0x04`)**: only Modbus `Read Input Registers` over TCP `:8000` (`src/api/dongle/packetCodec.js`). Never implement `0x03`/`0x06`/`0x10` or write inverter settings. Tested by `tests/dongle/packetCodec.test.js`.
2. **Auth is server-side session only, NEVER Origin**: never trust `Origin` or its absence. Sessions live in HttpOnly cookie `flux_session` (`server/auth/sessions.js`). Public unauthenticated endpoints are only the Overview allowlist summary (`toPublicLiveSummary`), `/api/schedule`, and health/status metadata. History, `/series`, `/table`, `/logs`, CSV — `requireSession` only.
3. **No leaks**: public responses must not contain `serialNum`, `account`, `plant`, dongle/tunnel IPs or URLs, raw `lastDongleError`, hex statuses, or `faultCode`. Never commit `.env`, `local.properties`, `keystore.properties`, `*.keystore`. Deployment-specific domains, VPS IPs, and schedule region URLs belong only in untracked `.env` / `local.properties`.
4. **Strict ≤ 400-line limit** for `.js/.jsx/.ts/.tsx/.kt/.py` modules (enforced by `npm run check-sizes` — ratchet: new files >400 are forbidden, legacy entries in `scripts/size-baseline.txt` cannot grow; goal is an empty baseline). Split god-files into facades (`index.js`, thin `*Page.jsx`, `*Client.js`) + focused modules (`services/`, `repos/`, `hooks/`, `components/`).
5. **Inverter local time**: for `YYYY-MM-DD HH:mm:ss` strings and night tariff use `parseLocalTimeToTs` / `hourInOffset` from `shared/timeInfo.js` (the VPS system clock is UTC — never parse via server local TZ).
6. **`LAN` badge meaning**: `LAN` means "the app receives data from the physical dongle" (`source === 'dongle'`), whether directly over LAN or relayed Home Dev → Cloudflare Tunnel → Cloud Prod. Otherwise `CLOUD`. The `ON GRID/ON BATTERY DURATION` timer counts **from the last source switch** (`powerSource.sinceTs` in SQLite) and **does not reset at 00:00**.
7. **No GitHub Actions** (quota exhausted; `.github/workflows` removed). Build and deploy only via local scripts in `scripts/`. `git push origin main` is only source sync.

---

## Environments and topology

Domains are configured via environment variables (`APP_DOMAIN`, `PROD_PUBLIC_URL`, `HOME_DONGLE_UPSTREAM_URL`) and `android/local.properties` (`flux.baseUrl`), not hardcoded in source.

| Environment | Address | Where and how it runs |
| :--- | :--- | :--- |
| **Cloud Prod (always on)** | `PROD_PUBLIC_URL` / `<prod-domain>` | VPS reachable via SSH alias `PROD_SSH` (default in script is overridable via env). Directory `/opt/flux`, `compose.prod.yaml`, container `flux-app`, external Docker network shared with the tunnel connector (`http://flux-app:3001`), loopback health `127.0.0.1:3002`. SQLite in volume `flux-prod-data`, APK in `/opt/flux/downloads` → `/downloads`. |
| **Home Dev (LAN + Cloudflare Tunnel)** | `APP_DOMAIN` / `<home-domain>`, LAN `http://<LAN-IP>:3001` | Project checkout directory, `compose.yaml`, container `flux-dev` (`flux:latest`), port `3001`, Traefik docker network `web`. Cloudflare Tunnel runs in a local `cloudflared` container (`TUNNEL_TOKEN`). Polls the dongle over LAN and serves local data to Prod via tunnel. Works in LAN without internet. |

**Prod data flow**: `dongle → Home Dev → https://<home-domain> (Cloudflare Tunnel) → Prod liveAggregator (X-Flux-Relay-Token header) → browser/WebView`. If Home Dev is unreachable, Prod falls back to Luxpower Cloud (`source: 'cloud'` → `CLOUD` badge). Prod history accumulates in its own SQLite and caches cloud daily tables in `kv_cache`.

**Outage schedule configuration**: `OUTAGE_GROUP` (queue), `OUTAGE_YASNO_URL` (YASNO API endpoint for your region/DSO), `OUTAGE_MIRROR_URL` (JSON mirror URL), `OUTAGE_SOURCE_MODE` (`auto` / `mirror_only` / `custom`), `OUTAGE_SCHEDULE_CUSTOM_URL`.

---

## Commands and deployment (no GitHub Actions)

| Action | Command |
| :--- | :--- |
| Check file sizes | `npm run check-sizes` |
| Unit/integration tests | `npm test` (`node --test`) or targeted `node --test tests/.../file.test.js` |
| Full pre-deploy check | `npm run verify` (sizes + tests + PWA build) |
| Rebuild Home Dev | `./scripts/deploy-dev.sh` (recreates container; applies `.env`) |
| Deploy Cloud Prod | `./scripts/deploy-prod.sh` (`PROD_SSH` SSH target, Docker build on VPS, health check `127.0.0.1:3002`) |
| Build signed APK | `./scripts/build-apk.sh` (JDK 17 + SDK in `~/android-dev/`, creates release key once, syncs URLs from `.env` into `android/local.properties`, generates `assetlinks.json`, runs tests + `assembleRelease`) |
| Publish APK to Prod | `./scripts/publish-apk.sh` (APK + `version.json` to `/opt/flux/downloads/`, `assetlinks.json` to `/opt/flux/assetlinks.json`) |
| Targeted Android tests | `cd android && JAVA_HOME=$HOME/android-dev/jdk17 ANDROID_HOME=$HOME/android-dev/sdk ./gradlew testDebugUnitTest` |

**Mandatory rule**: after applying any code changes (backend, `client/`, `shared/`, `src/`) or `.env` changes — immediately rebuild and restart Home Dev via `./scripts/deploy-dev.sh` (after `npm run verify`), wait for health check, and confirm changes appear in `/api/public/live` / container API. `vite build` or editing files on disk does **not** update the running `flux-dev` container. Prod (`./scripts/deploy-prod.sh`) — only on explicit user request. Exception: documentation-only changes (`docs/`, `AGENTS.md`).

**Cloudflare Zero Trust requirement** (manual panel step or CF API token): tunnels are remotely managed (`TUNNEL_TOKEN`). Public Hostname records needed:
- on the local tunnel: `<home-domain>` → service `http://traefik:80` (Host header preserved — Traefik routes to `flux-dev`);
- on the VPS tunnel: `<prod-domain>` → service `http://flux-app:3001`.

---

## Reading and LLM-efficiency rules (mandatory)

1. **Reading order**: routing table below or `grep` by symbol → targeted `read(offset, limit)` (60–150 lines). Read `docs/ai-codebase-map.md` first for an unfamiliar subsystem instead of reading the whole repo.
2. **Prohibited**: bulk reading whole files, using `cat`/`head` via shell to bypass read limits, re-reading ranges already read in this session.
3. **Verification output**: redirect noisy commands (`gradle`, `vite build`, `npm install`, `docker build`) to a log file (`> /tmp/flux-check.log 2>&1`), report only exit code and `tail -n 30` (≤50 lines).
4. **Subagents and web tools off by default**: `opencode.jsonc` sets `"effect": "ask"` for `subagent`, `websearch`, `webfetch`. Do not call them without real need (unfamiliar subsystem not covered by grep, or external API/docs). If a subagent is launched (with user consent): it returns **only `path:line` references and ≤10 lines of output**, no code dumps and no nested subagents (enforced in `opencode.jsonc`).
5. Run independent checks/writes in a single parallel block. Details: `docs/token-workflow.md`.

---

## Task routing ("task → first files → first test")

| Task | First files (grep → targeted read) | First test / check |
| :--- | :--- | :--- |
| Live source (dongle / tunnel / cloud) | `server/services/liveAggregator.js`, `homeRelayClient.js` | `node --test tests/auth/publicAccess.test.js` |
| Dongle protocol, CRC, register scale | `src/api/dongle/packetCodec.js`, `registerDecoder.js`, `dongleMappers.js` | `node --test tests/dongle/packetCodec.test.js tests/dongle/dongleMappers.test.js` |
| Grid/battery runtime timer (no 00:00 reset) | `server/services/sourceStateService.js`, `sourceStateSeed.js`, `server/repos/sourceStateRepo.js` | `node --test tests/services/sourceStateService.test.js` |
| SQLite schema / sample writes / retention | `server/storage/db.js`, `server/repos/samplesWriteRepo.js`, `samplesReadRepo.js` | `node --test tests/services/sourceStateService.test.js` |
| Unauthenticated access / field leaks / sessions | `server/auth/serializers.js`, `sessions.js`, `permissions.js` | `node --test tests/auth/publicAccess.test.js` |
| History (cloud + SQLite), CSV | `server/services/historyService.js`, `cloudAdapters.js`, `csvExport.js` | `node --test tests/auth/publicAccess.test.js` |
| Periods `1D/7D/30D`, buckets, cost `₴`, dips | `server/services/seriesCalculator.js`, `shared/energy/energyIntegrate.js`, `gridQuality.js` | `node --test tests/services/seriesCalculator.test.js` |
| Charge/discharge efficiency, losses, usable battery kWh, W balance | `shared/energy/seriesParse.js`, `shared/liveModel.js` | `node --test tests/dongle/dongleMappers.test.js tests/services/liveBalance.test.js` |
| Outage schedule (`on/off/maybe`), `Next in` | `shared/schedule/logic.js`, `parsers.js`, `view.js`, `server/services/scheduleService.js` | `node --test tests/schedule/logic.test.js` |
| Overview rings, charge/discharge/BYPASS/EPS modes | `client/src/features/overview/OverviewPage.jsx`, `hooks/useOverviewModel.js`, `components/InverterRingHero.jsx` | `npm --prefix client run build` |
| Consumption equalizer, tooltip, KPI | `client/src/features/consumption/ConsumptionPage.jsx`, `components/EnergyPulseDesktop.jsx` | `npm --prefix client run build` |
| Uptime timeline, switch log | `client/src/features/uptime/UptimePage.jsx`, `components/PowerSourceTimeline.jsx` | `npm --prefix client run build` |
| Diagnostics: battery packs, SOH B1–B3, voltage, temps | `client/src/features/diagnostics/DiagnosticsPage.jsx`, `shared/energy/batteryHealth.js` | `npm --prefix client run build` |
| Logs: 90/22 registers, name search, CSV UI | `shared/params/paramMeta.js`, `client/src/features/logs/LogsPage.jsx`, `components/ParamGroups.jsx` | `npm run check-sizes && npm --prefix client run build` |
| Reserved outage chart page `#/schedule` | `client/src/config/features.js`, `client/src/features/schedule/SchedulePage.jsx`, `client/src/shared/hooks/useFluxQueries.js` | `npm --prefix client run build` |
| PWA manifest / Service Worker / offline cache | `client/vite.config.js`, `client/src/shared/api/client.js` | `npm --prefix client run build` |
| Widget: layout, colors, day strip | `android/app/src/main/java/com/flux/app/WidgetRenderer.kt`, `WidgetStripBitmap.kt`, `WidgetIntents.kt` | `./gradlew testDebugUnitTest` (in `android/`, with JAVA_HOME above) |
| App launch (WebView PWA) and widget taps | `android/app/src/main/java/com/flux/app/MainActivity.kt`, `WidgetIntents.kt` | `testDebugUnitTest assembleRelease` |

Detailed subsystem map: `docs/ai-codebase-map.md`. Deployment runbook and tunnel setup: `docs/deploy-runbook.md`.
