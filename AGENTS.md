# AGENTS.md — Flux

**Flux** — мониторинг инвертора **Luxpower SNA 6000** и связки **3× Dyness B4850** (48V 50Ah каждый: номинал 7.2 кВт·ч, полезный запас выше отсечки 15% SOC = **6.12 кВт·ч**). Фотопанели (PV) сейчас не подключены (`0 W`).

**Стек**: Node.js 22 (Express 5, **ESM**) + `better-sqlite3` (WAL), React 18 + Vite 5 + Tailwind + TanStack Query + HashRouter (`client/`), PWA (`vite-plugin-pwa`), Android (`android/`, Kotlin — одно приложение TWA + виджет, `applicationId com.flux.app`).

---

## Критические инварианты

1. **Донгл строго Read-Only (`0x04`)**: только Modbus `Read Input Registers` по TCP `:8000` (`src/api/dongle/packetCodec.js`). Никогда не реализовывать `0x03`/`0x06`/`0x10` или запись настроек инвертора. Тест `tests/dongle/packetCodec.test.js` проверяет это.
2. **Авторизация — только серверная сессия, НЕ Origin**: никогда не доверять `Origin` или отсутствию `Origin`. Сессии в HttpOnly cookie `flux_session` (`server/auth/sessions.js`). Публично без входа доступны только allowlist-сводка Overview (`toPublicLiveSummary`) и расписание отключений. История, `/series`, `/table`, `/logs`, CSV — только `requireSession`.
3. **Утечки закрыты**: публичные ответы не содержат `serialNum`, `account`, `plant`, IP/URL донгла/туннеля, сырых `lastDongleError`, hex-статусов и `faultCode`. Секреты `.env`, `keystore.properties`, `*.keystore` никогда не коммитить.
4. **Жёсткий лимит ≤ 400 строк** для модулей `.js/.jsx/.ts/.tsx/.kt/.py` (контроль `npm run check-sizes` — ratchet: новые файлы >400 запрещены, legacy из `scripts/size-baseline.txt` не могут расти; цель — пустой baseline). Разбивать god-файлы на фасады (`index.js`, тонкий `*Page.jsx`, `*Client.js`) + узкие модули (`services/`, `repos/`, `hooks/`, `components/`).
5. **Локальное время инвертора**: для разбора строк `YYYY-MM-DD HH:mm:ss` и ночного тарифа использовать `parseLocalTimeToTs` / `hourInOffset` из `shared/timeInfo.js` (на VPS в Амстердаме системное время UTC — парсить через локальную TZ сервера нельзя).
6. **Смысл бейджа `LAN`**: `LAN` означает «приложение получает данные с физического донгла» (`source === 'dongle'`), независимо от того, идёт ли он напрямую по LAN или ретранслируется Home Dev → Cloudflare Tunnel → Amsterdam Prod. Иначе — `CLOUD`. Таймер `ON GRID/ON BATTERY DURATION` идёт **с момента последнего переключения источника** (`powerSource.sinceTs` в SQLite) и **не сбрасывается в 00:00**.
7. **Никаких GitHub Actions** (исчерпана квота; `.github/workflows` удалены). Сборка и деплой — только локальными скриптами из `scripts/`. `git push origin main` — только синхронизация исходников.

---

## Окружения и топология

| Контур | URL / адрес | Где и как работает |
| :--- | :--- | :--- |
| **Amsterdam Prod (постоянный аптайм)** | `https://flux.kidev.uk` | VPS `aether-prod` (`193.123.62.53`, SSH alias в `~/.ssh/config`). Каталог `/opt/flux`, compose `compose.prod.yaml`, контейнер `flux-app`, сеть `aether_default` (доступен из `aether-cloudflared` как `http://flux-app:3001`), loopback health `127.0.0.1:3002`. SQLite в volume `flux-prod-data`, APK в `/opt/flux/downloads` → `/downloads`. |
| **Home Dev (дом, LAN + Cloudflare Tunnel)** | `https://flux-local.kidev.uk`, LAN `http://<LAN-IP>:3001` | Папка `/home/local/projects/flux`, `compose.yaml`, контейнер `flux-dev` (`flux:latest`), порт `3001`, Traefik docker-сеть `web`. Cloudflare Tunnel — локальный контейнер `cloudflared` (`TUNNEL_TOKEN`). Опрашивает донгл по LAN и отдаёт локальные данные по туннелю Prod'у. Работает в LAN без интернета. |
| **Старый dev-домен** | `https://data-visualizer.kidev.uk` | Временно включён в Traefik label роутера `flux-local` для бесшовной миграции. |

**Поток данных Prod**: `донгл → Home Dev → https://flux-local.kidev.uk (Cloudflare Tunnel) → Prod liveAggregator (с заголовком X-Flux-Relay-Token) → браузер/TWA`. При недоступности Home Dev Prod переходит на Luxpower Cloud (`source: 'cloud'` → бейдж `CLOUD`). История Prod накапливает в своей SQLite и кэширует суточные таблицы облака в `kv_cache`.

---

## Команды и деплой (без GitHub Actions)

| Действие | Команда |
| :--- | :--- |
| Проверка размеров | `npm run check-sizes` |
| Unit/integration тесты | `npm test` (`node --test`) или точечно `node --test tests/.../file.test.js` |
| Полная проверка перед деплоем | `npm run verify` (размеры + тесты + сборка PWA) |
| Пересборка Home Dev | `./scripts/deploy-dev.sh` (пересоздаёт контейнер; `.env` применяется) |
| Деплой Amsterdam Prod | `./scripts/deploy-prod.sh` (SSH `aether-prod`, сборка Docker на VPS, health-check `127.0.0.1:3002`) |
| Сборка подписанного APK | `./scripts/build-apk.sh` (JDK 17 и SDK в `~/android-dev/`, релизный ключ создаётся один раз локально, генерирует `assetlinks.json`, тесты + `assembleRelease`) |
| Публикация APK на Prod | `./scripts/publish-apk.sh` (APK + `version.json` в `/opt/flux/downloads/`, `assetlinks.json` в `/opt/flux/assetlinks.json`) |
| Точечные Android-тесты | `cd android && JAVA_HOME=$HOME/android-dev/jdk17 ANDROID_HOME=$HOME/android-dev/sdk ./gradlew testDebugUnitTest` |

**Требование Cloudflare Zero Trust (ручной шаг в панели или CF API токен)**: туннели удалённо управляемые (`TUNNEL_TOKEN`). Нужны Public Hostname записи:
- на локальном туннеле: `flux-local.kidev.uk` → service `http://traefik:80` (Host header сохраняется — Traefik маршрутизирует на `flux-dev`);
- на туннеле VPS (`aether-cloudflared`): `flux.kidev.uk` → service `http://flux-app:3001`.

---

## Правила чтения и LLM-экономии (обязательно)

1. **Порядок чтения**: таблица маршрутизации ниже или `grep` по символу → точечный `read(offset, limit)` (60–150 строк). Сначала карта `docs/ai-codebase-map.md` для незнакомой подсистемы, не чтение репозитория целиком.
2. **Запреты**: не читать файлы целиком пачкой, не использовать `cat`/`head` через shell для обхода лимитов, не перечитывать уже прочитанные диапазоны в этой сессии.
3. **Вывод проверок**: шумные команды (`gradle`, `vite build`, `npm install`, `docker build`) перенаправлять в лог-файл (`> /tmp/flux-check.log 2>&1`), в ответ выводить только exit code и `tail -n 30` (≤50 строк).
4. **Subagents и веб-инструменты выключены по умолчанию**: в `opencode.jsonc` стоит `"effect": "ask"` для `subagent`, `websearch`, `webfetch`. Не пытаться вызывать их без реальной необходимости (незнакомая подсистема, которую не закрывает grep, либо внешние API/доки). Если субагент запущен (с согласия пользователя): он возвращает **только `путь:строка` и вывод ≤ 10 строк**, не вставляет дампы кода и не порождает других субагентов (уже закреплено в `opencode.jsonc`).
5. Независимые проверки/записи выполнять одним параллельным блоком. Подробнее: `docs/token-workflow.md`.

---

## Маршрутизация задач («задача → первые файлы → первый тест»)

| Задача | Первые файлы (grep → точечный read) | Первый тест / проверка |
| :--- | :--- | :--- |
| Источник live (донгл / туннель / облако) | `server/services/liveAggregator.js`, `homeRelayClient.js` | `node --test tests/auth/publicAccess.test.js` |
| Протокол донгла, CRC, масштаб регистров | `src/api/dongle/packetCodec.js`, `registerDecoder.js`, `dongleMappers.js` | `node --test tests/dongle/packetCodec.test.js tests/dongle/dongleMappers.test.js` |
| Таймер работы на сети/АКБ (не сбрасывается 00:00) | `server/services/sourceStateService.js`, `sourceStateSeed.js`, `server/repos/sourceStateRepo.js` | `node --test tests/services/sourceStateService.test.js` |
| SQLite схема / запись срезов / retention | `server/storage/db.js`, `server/repos/samplesWriteRepo.js`, `samplesReadRepo.js` | `node --test tests/services/sourceStateService.test.js` |
| Доступ без логина / утечки полей / сессии | `server/auth/serializers.js`, `sessions.js`, `permissions.js` | `node --test tests/auth/publicAccess.test.js` |
| История (облако + SQLite), CSV | `server/services/historyService.js`, `cloudAdapters.js`, `csvExport.js` | `node --test tests/auth/publicAccess.test.js` |
| Периоды `1D/7D/30D`, бакеты, стоимость `₴`, просадки | `server/services/seriesCalculator.js`, `shared/energy/energyIntegrate.js`, `gridQuality.js` | `node --test tests/services/seriesCalculator.test.js` |
| КПД `85.5%`, потери, `6.12 kWh`, баланс Вт | `shared/energy/seriesParse.js`, `shared/liveModel.js` | `node --test tests/dongle/dongleMappers.test.js` |
| График отключений (`on/off/maybe`), `Next in` | `shared/schedule/logic.js`, `parsers.js`, `view.js`, `server/services/scheduleService.js` | `node --test tests/schedule/logic.test.js` |
| Overview кольца, режимы заряд/разряд/BYPASS/EPS | `client/src/features/overview/OverviewPage.jsx`, `hooks/useOverviewModel.js`, `components/InverterRingHero.jsx` | `npm --prefix client run build` |
| Consumption эквалайзер, тултип, KPI | `client/src/features/consumption/ConsumptionPage.jsx`, `components/EnergyPulseDesktop.jsx` | `npm --prefix client run build` |
| Uptime таймлайн, журнал переключений | `client/src/features/uptime/UptimePage.jsx`, `components/PowerSourceTimeline.jsx` | `npm --prefix client run build` |
| Diagnostics: SOH B1–B3, напряжение, температуры | `client/src/features/diagnostics/DiagnosticsPage.jsx`, `shared/energy/batteryHealth.js` | `npm --prefix client run build` |
| Logs: 90/22 регистра, поиск по имени, CSV UI | `shared/params/paramMeta.js`, `client/src/features/logs/LogsPage.jsx`, `components/ParamGroups.jsx` | `npm run check-sizes && npm --prefix client run build` |
| Будущая страница графика отключений `#/schedule` | `client/src/config/features.js`, `client/src/features/schedule/SchedulePage.jsx`, `client/src/shared/hooks/useFluxQueries.js` | `npm --prefix client run build` |
| PWA манифест / Service Worker / офлайн кэш | `client/vite.config.js`, `client/src/shared/api/client.js` | `npm --prefix client run build` |
| Виджет: разметка, цвета, полоса суток | `android/app/src/main/java/com/flux/app/WidgetRenderer.kt`, `WidgetStripBitmap.kt`, `WidgetIntents.kt` | `./gradlew testDebugUnitTest` (в `android/`, с JAVA_HOME выше) |
| Запуск приложения (WebView PWA) и тапы виджета | `android/app/src/main/java/com/flux/app/MainActivity.kt`, `WidgetIntents.kt` | `testDebugUnitTest assembleRelease` |

Подробная карта подсистем: `docs/ai-codebase-map.md`. Runbook деплоя и настройки туннелей: `docs/deploy-runbook.md`.
