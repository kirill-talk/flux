# Flux — карта подсистем (для LLM)

Компактная навигация. Читать перед поиском по незнакомому модулю. Все модули ≤ 400 строк (`npm run check-sizes`).

## Поток данных

```
[LAN Dongle TCP:8000 Modbus 0x04]
        │  readAllInputBanksViaTcp → buildDongleSnapshot (live + tableRow[90] + chartPoint)
        ▼
[Home Dev: DongleClient] ──(onSample → liveAggregator.saveToDb)──► SQLite (samples, power_source_state)
        │ pollSnapshot (кэш 15s)                                    │
        ▼                                                           │
[/api/internal/relay/live] ◄──(X-Flux-Relay-Token, HTTPS Tunnel flux-local.kidev.uk)── [Amsterdam Prod: homeRelayClient]
                                                                                          │
 [Luxpower Cloud getInverterRuntime] ──(fallback при недоступном донгле)──► liveNormalizer.normalizeCloudLive
                                                                                          │
                                                          liveAggregator ─► sourceStateService (session since_ts)
                                                                                          │
                                        ┌─────────────────────────────────────────────────┴─────────────────┐
                                        ▼                                                                 ▼
                         /api/public/live (toPublicLiveSummary allowlist)              /api/telemetry/live (requireSession)
                                        │                                                                 │
                          OverviewPage + TopBar (React Query 15s)                   Diagnostics / Logs / Series / Table / CSV (React Query)
```

## Модули backend (`server/`, `src/api/`, `shared/`)

| Путь | Ответственность | Точки входа / ключевые экспорты |
| :--- | :--- | :--- |
| `server/index.js` | Точка входа процесса: cloud login, seed таймера, фоновые интервалы, graceful shutdown | `initLuxpower`, `startIntervals` |
| `server/app.js` | Сборка Express: CORS whitelist, PNA header, роуты, `/.well-known/assetlinks.json`, `/downloads`, статика PWA | `createApp(ctx)` |
| `server/services/contextFactory.js` | Фабрика зависимостей (в тестах принимает мок `cloudClient`/`dongleClient`/`dbPath: ':memory:'`) | `createContext(overrides)` |
| `src/api/dongle/packetCodec.js` | Пакеты `0x04`, CRC16, разбор TCP-кадров `0xa1 0x1a` | `buildReadInputPacket`, `extractInputBankResponses` |
| `src/api/dongle/tcpTransport.js` | Постоянный TCP-сокет, чтение банков 0/40/80, реконнект при stale-сокете | `readAllInputBanksViaTcp`, `destroyTransportSocket` |
| `src/api/dongle/registerDecoder.js` | Байты регистров → физические величины (В, А, Вт, Гц, °C, кВт·ч) | `decodeRawRegisters` |
| `src/api/dongle/dongleMappers.js` | Канонический `live` + запись всех 90 ключей `tableRow` | `buildDongleSnapshot` |
| `src/api/dongle/DongleClient.js` | Фасад опроса донгла (15s кэш, fast-path 3.5s, колбэк `onSample`) | `LuxpowerDongleClient.pollSnapshot/getLiveTelemetry` |
| `src/api/luxpower.js` | HTTP-клиент Luxpower Cloud с авто-relogin на `UNLOGIN_ERROR` | `login`, `getInverterRuntime`, `getDayDataTable`, `getDayChart` |
| `server/services/liveNormalizer.js` | Облачный live (строки, шкалы ×10/×100) → канонический `live` | `normalizeCloudLive` |
| `server/services/liveAggregator.js` | Выбор источника: dev=LAN донгл, prod=relay через туннель → fallback облако; запись в SQLite (1 мин + переходы) | `getLive`, `getPublicLive`, `saveToDb` |
| `server/services/sourceStateService.js` | Непрерывный `mode`/`sinceTs` с последнего перехода в SQLite (переживает 00:00 и рестарт) | `observe`, `getCurrent` |
| `server/services/sourceStateSeed.js` | Первичное заполнение `sinceTs` из истории облака, если БД только создана | `seedSourceStateFromCloud` |
| `server/services/historyService.js` + `cloudAdapters.js` | Слияние суточной телеметрии SQLite и облака (облако кэшируется в `kv_cache`, офлайн отдаёт устаревший кэш) | `getDayBundle`, `getRangePoints` |
| `server/services/seriesCalculator.js` | Бакеты эквалайзера, интеграл кВт·ч/UAH, Uptime интервалы, Grid Quality KPI | `buildConsumptionSeries`, `buildUptimeSeries`, `buildGridSeries` |
| `server/services/scheduleService.js` | Fetch YASNO → GitHub mirror (ETag/304), TTL 30 мин, fallback в кэш при офлайне | `getView`, `refresh`, `getSnapshot` |
| `server/auth/sessions.js` | Map сессий с TTL + HttpOnly cookie (`Secure` на https) | `createSessionStore`, `setSessionCookie`, `readSessionToken` |
| `server/auth/permissions.js` | Middleware `attachSession`/`requireSession`, login Luxpower / viewer, проверка владельца SN (TTL 12 ч) | `createPermissions` |
| `server/auth/serializers.js` | Публичный allowlist (`toPublicLiveSummary`) и безопасный `/api/status` | `toPublicLiveSummary`, `toSafeStatusPayload` |
| `server/routes/` | HTTP-слой: `auth`, `public`, `telemetry` (защищён), `schedule` (публичный), `relay` (по токену) | `create*Router` |
| `server/storage/db.js`, `server/repos/*.js` | SQLite WAL: `samples`, `power_source_state`, `power_events`, `kv_cache`, `schedule_cache` | репозитории по срезам (узкий SQL) |
| `shared/energy/*` | Чистая математика: баланс/КПД (`seriesParse`), кВт·ч/тарифы (`energyIntegrate`), ETA (`runtimeEta`), SOH B1–B3 (`batteryHealth`), интервалы (`sourceHistory`), напряжение (`gridQuality`) | используется и backend, и тестами |
| `shared/schedule/` | Порт Kotlin `ScheduleLogic`/`ScheduleParsers` (`on/off/maybe`, `emergency`, `fillGaps`, `merged`) + view-модель | `buildScheduleView`, `parseYasnoBlackout`, `parseMirror` |
| `shared/params/paramMeta.js` | Ровно **90** параметров (22 `pinned: true`) и `formatParamValue` | `PARAM_META`, `searchParamMeta` |

## Frontend (`client/src/`)

| Путь | Ответственность |
| :--- | :--- |
| `main.jsx`, `app/App.jsx` | HashRouter маршруты (`/overview`, `/consumption`, `/uptime`, `/diagnostics`, `/logs`, `/schedule` за флагом) |
| `app/FluxContext.jsx` | Контекст: `session` (из `/api/status`), `login`/`logout` (чищает кэши при выходе), `settings` (localStorage `flux-settings-v1`), `t` переводчик |
| `shared/api/client.js` | `apiJson` (`credentials: 'include'`), кандидаты `customApiUrl`/`lanApiUrl`, офлайн-fallback в IndexedDB (`idb-keyval`), `downloadCsvFile` |
| `shared/hooks/useFluxQueries.js` | TanStack Query хуки (`usePublicLive`, `useProtectedLive`, `useScheduleQuery`, `useSeriesQuery` — только для залогиненных) + `useNow` (тикает раз в секунду без refetch) |
| `layout/` | `TopBar` (бейджи `GRID/EPS` и `LAN/CLOUD`), `MobileNav` (5 вкладок), `AppShell` |
| `features/auth/`, `features/settings/` | Модалка входа `AuthModal` и `SettingsModal` (тарифы, очередь отключений, URL, скачивание APK) |
| `features/overview/` | Live-схема (строгий flex на desktop 1440×900 и мобильная из макета): кольца КПД/SOC, коннекторы, режим `BYPASS/EPS/CHARGING`, таймер сессии с сервера, полоса расписания |
| `features/consumption/` | SVG эквалайзер (desktop вертикальный, mobile горизонтальный зеркальный), тултип слота, 4 KPI |
| `features/uptime/` | Кривая SOC + полосы источника, 4 KPI (`CURRENT STREAK` без сброса 00:00), журнал переключений с фильтрами |
| `features/diagnostics/` | 3 кольца (`Battery & BMS` / `Grid Quality` с `Off-grid` / `Thermal Core`), карточка SOH B1–B3 (поповер/инлайн), график напряжения сети, 4 KPI |
| `features/logs/` | `Stream` (список + инспектор 22/90) / `Table`, поиск по названию параметра (`ParamGroups.jsx` использует `selectVisibleParams` из `paramMeta`), мобильный детальный экран через `?t=` |
| `features/schedule/` + `config/features.js` | Зарезервированный модуль под будущий макет страницы графика отключений (роут `#/schedule`, флаг `FEATURE_SCHEDULE_PAGE=false`) |

## Android (`android/`, пакет `com.flux.app`)

- **Одно приложение = TWA (`MainActivity` + `twa/TwaLauncher`) + нативный виджет.** TWA загружает `https://flux.kidev.uk` через `TrustedWebActivityIntentBuilder` (получает UI-обновления удалённо при деплое веба на сервер). Для отсутствия адресной строки на Prod должен отдаваться корректный `/.well-known/assetlinks.json` (SHA-256 release ключа).
- Виджет работает автономно от PWA: `WorkManager` (`WidgetWorkScheduler` + `worker/TelemetryUpdateWorker`) обновляет данные через `TelemetryRepository` (режим `PROXY` на `https://flux.kidev.uk/api` по сессионной cookie или `DIRECT` напрямую на Luxpower Cloud) и `ScheduleRepository`. Секреты в Keystore (`CredentialsStore`).
- Разбиение виджета (все <400 строк): `BatteryWidgetProvider` (фасад ресивера) → `WidgetRenderer` (`RemoteViews`) + `WidgetStripBitmap` (Canvas-полоса суток со скруглёнными углами) + `WidgetPalette` + `WidgetIntents` (deep-link в TWA на `overview` или `uptime`; для будущей страницы поменять константу `ROUTE_SCHEDULE` на `"schedule"`) + `WidgetWorkScheduler`.
- Экран настроек виджета (`ui/WidgetConfigureActivity` + `activity_configure.xml`) открывается лаунчером при размещении виджета. Старые нативные экраны (`DashboardFragment`, `ScheduleFragment`, `SettingsFragment`) удалены.

## Хранилище

- **SQLite** (`SQLITE_PATH`): таблицы `samples` (`ts` PK epoch ms, метрики в колонках, полные 90 полей в `payload_json`), `power_source_state` (`inverter_sn`, `mode`, `since_ts`, `start_soc`), `power_events`, `kv_cache` (`ctable:*` дневные таблицы облака, `schedule:*` расписание). На Prod дополнительно идёт зеркальный sync сырых строк с Home Dev (`homeSampleSync`).
- **localStorage клиента**: только ключ `flux-settings-v1` (язык, тарифы, очередь, URL API). Luxpower cookie в браузере НЕ хранится.
