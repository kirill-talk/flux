# Flux — Subsystem Map (for LLMs)

Compact navigation guide. Read before searching an unfamiliar module. All modules are ≤ 400 lines (`npm run check-sizes`).

## Data flow

```
[LAN Dongle TCP:8000 Modbus 0x04]
        │  readAllInputBanksViaTcp → buildDongleSnapshot (live + tableRow[90] + chartPoint)
        ▼
[Home Dev: DongleClient] ──(onSample → liveAggregator.saveToDb)──► SQLite (samples, power_source_state)
        │ pollSnapshot (15s cache)                                │
        ▼                                                        ▼
[/api/internal/relay/live] ◄──(X-Flux-Relay-Token, HTTPS tunnel <home-domain>)── [Cloud Prod: homeRelayClient]
                                                                                          │
 [Luxpower Cloud getInverterRuntime] ──(fallback when dongle unreachable)──► liveNormalizer.normalizeCloudLive
                                                                                          │
                                                          liveAggregator ─► sourceStateService (session since_ts)
                                                                                          │
                                        ┌─────────────────────────────────────────────────┴─────────────────┐
                                        ▼                                                                 ▼
                         /api/public/live (toPublicLiveSummary allowlist)              /api/telemetry/live (requireSession)
                                        │                                                                 │
                          OverviewPage + TopBar (React Query 15s)                   Diagnostics / Logs / Series / Table / CSV (React Query)
```

## Backend modules (`server/`, `src/api/`, `shared/`)

| Path | Responsibility | Entry points / key exports |
| :--- | :--- | :--- |
| `server/index.js` | Process entry point: cloud login, timer seed, background intervals, graceful shutdown | `initLuxpower`, `startIntervals` |
| `server/app.js` | Express setup: env-driven CORS whitelist, PNA header, routes, `/.well-known/assetlinks.json`, `/downloads`, PWA statics | `createApp(ctx)` |
| `server/services/contextFactory.js` | Dependency factory (tests pass mock `cloudClient`/`dongleClient`/`dbPath: ':memory:'`) | `createContext(overrides)` |
| `src/api/dongle/packetCodec.js` | `0x04` packets, CRC16, `0xa1 0x1a` TCP frame parsing | `buildReadInputPacket`, `extractInputBankResponses` |
| `src/api/dongle/tcpTransport.js` | Persistent TCP socket, banks 0/40/80 reads, reconnect on stale socket | `readAllInputBanksViaTcp`, `destroyTransportSocket` |
| `src/api/dongle/registerDecoder.js` | Register bytes → physical values (V, A, W, Hz, °C, kWh) | `decodeRawRegisters` |
| `src/api/dongle/dongleMappers.js` | Canonical `live` + all 90 `tableRow` keys | `buildDongleSnapshot` |
| `src/api/dongle/DongleClient.js` | Dongle polling facade (15s cache, 3.5s fast-path, `onSample` callback) | `LuxpowerDongleClient.pollSnapshot/getLiveTelemetry` |
| `src/api/luxpower.js` | Luxpower Cloud HTTP client with auto-relogin on `UNLOGIN_ERROR` | `login`, `getInverterRuntime`, `getDayDataTable`, `getDayChart` |
| `server/services/liveNormalizer.js` | Cloud live payload (strings, ×10/×100 scales) → canonical `live` | `normalizeCloudLive` |
| `server/services/liveAggregator.js` | Source selection: dev=LAN dongle, prod=tunnel relay → cloud fallback; SQLite writes (1 min + transitions) | `getLive`, `getPublicLive`, `saveToDb` |
| `server/services/sourceStateService.js` | Continuous `mode`/`sinceTs` from last transition in SQLite (survives 00:00 and restarts) | `observe`, `getCurrent` |
| `server/services/sourceStateSeed.js` | Initial `sinceTs` seed from cloud history when DB is new | `seedSourceStateFromCloud` |
| `server/services/historyService.js` + `cloudAdapters.js` | Merge SQLite and cloud daily telemetry (cloud cached in `kv_cache`, stale cache served offline) | `getDayBundle`, `getRangePoints` |
| `server/services/seriesCalculator.js` | Equalizer buckets, kWh/UAH integral, Uptime intervals, Grid Quality KPI | `buildConsumptionSeries`, `buildUptimeSeries`, `buildGridSeries` |
| `server/services/scheduleService.js` | Fetches `OUTAGE_YASNO_URL` and/or `OUTAGE_MIRROR_URL` (ETag/304), 30-min TTL, cache fallback offline | `getView`, `refresh`, `getSnapshot` |
| `server/auth/sessions.js` | Session Map with TTL + HttpOnly cookie (`Secure` on https) | `createSessionStore`, `setSessionCookie`, `readSessionToken` |
| `server/auth/permissions.js` | `attachSession`/`requireSession` middleware, Luxpower/viewer login, owner SN verification (12h TTL) | `createPermissions` |
| `server/auth/serializers.js` | Public allowlist (`toPublicLiveSummary`) and safe `/api/status` | `toPublicLiveSummary`, `toSafeStatusPayload` |
| `server/routes/` | HTTP layer: `auth`, `public`, `telemetry` (protected), `schedule` (public), `relay` (token) | `create*Router` |
| `server/storage/db.js`, `server/repos/*.js` | SQLite WAL: `samples`, `power_source_state`, `power_events`, `kv_cache`, `schedule_cache` | per-domain narrow-SQL repos |
| `shared/energy/*` | Pure math: balance/efficiency (`seriesParse`), kWh/tariffs (`energyIntegrate`), ETA (`runtimeEta`), SOH (`batteryHealth`), intervals (`sourceHistory`), voltage (`gridQuality`) | shared by backend, client, and tests |
| `shared/schedule/` | Kotlin `ScheduleLogic`/`ScheduleParsers` port (`on/off/maybe`, `emergency`, `fillGaps`, `merged`) + view model | `buildScheduleView`, `parseYasnoBlackout`, `parseMirror` |
| `shared/params/paramMeta.js` | Exactly **90** parameters (22 `pinned: true`) and `formatParamValue` | `PARAM_META`, `searchParamMeta` |

## Frontend (`client/src/`)

| Path | Responsibility |
| :--- | :--- |
| `main.jsx`, `app/App.jsx` | HashRouter routes (`/overview`, `/consumption`, `/uptime`, `/diagnostics`, `/logs`, `/schedule` behind flag) |
| `app/FluxContext.jsx` | Context: `session` (from `/api/status`), `login`/`logout` (clears caches on sign-out), `settings` (localStorage `flux-settings-v1`), `t` translator |
| `shared/api/client.js` | `apiJson` (`credentials: 'include'`), `customApiUrl`/`lanApiUrl` candidates, IndexedDB offline fallback (`idb-keyval`), `downloadCsvFile` |
| `shared/hooks/useFluxQueries.js` | TanStack Query hooks (`usePublicLive`, `useProtectedLive`, `useScheduleQuery`, `useSeriesQuery` — signed-in only) + `useNow` (1s tick without refetch) |
| `layout/` | `TopBar` (`GRID/EPS` and `LAN/CLOUD` badges), `MobileNav` (5 tabs), `AppShell` |
| `features/auth/`, `features/settings/` | Sign-in `AuthModal` and `SettingsModal` (tariffs, outage group, API URL, APK download) |
| `features/overview/` | Live flow diagram (strict flex on desktop 1440×900 and mobile layout): efficiency/SOC rings, connectors, `BYPASS/EPS/CHARGING` modes, server session timer, schedule strip |
| `features/consumption/` | SVG equalizer (vertical on desktop, mirrored horizontal on mobile), slot tooltip, KPI cards |
| `features/uptime/` | SOC curve + source strips, KPI cards (`CURRENT STREAK` without 00:00 reset), switch log with filters |
| `features/diagnostics/` | Battery packs & BMS / Grid Quality (`Off-grid`) / thermal & voltage panels, pack SOH cards, tolerance ranges |
| `features/logs/` | `Stream` (list + 22/90 inspector) / `Table`, parameter name search (`ParamGroups.jsx` uses `selectVisibleParams` from `paramMeta`), mobile detail screen via `?t=` |
| `features/schedule/` + `config/features.js` | Reserved module for a future outage chart page (route `#/schedule`, flag `FEATURE_SCHEDULE_PAGE=false`) |

## Android (`android/`, package `com.flux.app`)

- **Single app = fullscreen WebView (`MainActivity`) hosting the PWA + native widget.** The WebView loads `BuildConfig.FLUX_BASE_URL` (from `android/local.properties` `flux.baseUrl`, env `FLUX_APP_URL`, or fallback `https://flux.example.com` at build time). UI updates arrive remotely whenever the web bundle is deployed on the server. Deep-link host in `AndroidManifest.xml` uses `${appHost}` manifest placeholder from the same base URL. Cookie session lives in `CookieManager`.
- Widget works independently of the WebView: `WorkManager` (`WidgetWorkScheduler` + `worker/TelemetryUpdateWorker`) refreshes data via `TelemetryRepository` (`PROXY` mode against `${FLUX_BASE_URL}/api` with session cookie or `DIRECT` mode straight to Luxpower Cloud) and `ScheduleRepository` (URLs from `BuildConfig.FLUX_YASNO_URL` / `FLUX_MIRROR_URL`, or custom URL). Secrets are stored in Android Keystore (`CredentialsStore`).
- Widget code split (all <400 lines): `BatteryWidgetProvider` (receiver facade) → `WidgetRenderer` (`RemoteViews`) + `WidgetStripBitmap` (Canvas day strip with rounded corners) + `WidgetPalette` + `WidgetIntents` (deep links to `overview` or `uptime` routes) + `WidgetWorkScheduler`.
- Widget settings screen (`ui/WidgetConfigureActivity` + `activity_configure.xml`) opens when placing the widget on a home screen.

## Storage

- **SQLite** (`SQLITE_PATH`): tables `samples` (`ts` PK epoch ms, metrics in columns, full 90 fields in `payload_json`), `power_source_state` (`inverter_sn`, `mode`, `since_ts`, `start_soc`), `power_events`, `kv_cache` (`ctable:*` cloud daily tables, `schedule:*` outage schedule). Prod also mirrors raw samples from Home Dev (`homeSampleSync`).
- **Client localStorage**: only `flux-settings-v1` (language, tariffs, outage group, API URL). Luxpower cookies are NOT stored in the browser.
