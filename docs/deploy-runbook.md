# Runbook: деплой Flux, туннели Cloudflare и APK (без GitHub Actions)

## 1. Топология

- **Amsterdam Prod**: VPS `aether-prod` (`193.123.62.53`, пользователь `ubuntu`, SSH-ключ `~/.ssh/aether_oci` на машине разработки). На VPS стоит Docker, а внешний HTTPS обслуживает контейнер `aether-cloudflared` (удалённо управляемый туннель Cloudflare). Внешняя сеть туннеля — docker-сеть `aether_default`.
- **Home Dev**: домашняя машина в WSL (`/home/local/projects/flux`), Docker-контейнер `flux-dev`, Traefik (`web` сеть) и локальный контейнер `cloudflared` (токен в `/home/local/traefik/.env`). Донгл Luxpower доступен по локальной сети `LUX_DONGLE_HOST` на TCP `8000`.

## 2. Настройка Public Hostname в Cloudflare (одноразово)

Туннели работают с `TUNNEL_TOKEN` и получают ingress-правила из панели Cloudflare (токен запуска не умеет менять ingress через API). Нужны две записи в **Zero Trust → Networks → Tunnels → Public Hostname**:

| Домен | К какому туннелю добавить | Service URL | Дополнительно |
| :--- | :--- | :--- | :--- |
| `flux-local.kidev.uk` | Локальный домашний туннель (тот, куда идёт `data-visualizer.kidev.uk`) | `http://traefik:80` | Публичный hostname тип HTTP. Traefik по заголовку `Host: flux-local.kidev.uk` направит запрос на контейнер `flux-dev:3001`. DNS CNAME создаётся панелью автоматически. |
| `flux.kidev.uk` | Туннель на VPS Амстердама (`aether-cloudflared`) | `http://flux-app:3001` | Публичный hostname тип HTTP. Контейнер `flux-app` подключён к сети `aether_default`, поэтому cloudflared VPS достаёт его по имени контейнера. |

До добавления записи Cloudflare отвечает на домене своим `404 page not found` — это нормально. Проверка после добавления:
`curl -s https://flux-local.kidev.uk/api/health` и `curl -s https://flux.kidev.uk/api/health` должны вернуть `{"ok":true,...}`.

## 3. Деплой Home Dev (локально)

```bash
./scripts/deploy-dev.sh
```

Скрипт гоняет `check-sizes` + unit-тесты, делает `docker compose down` и `docker compose up -d --build` и ждёт `GET /api/health` на `:3001`. SQLite хранится в именованном volume `flux_flux-dev-data` — пересоздание контейнера историю и таймер `since_ts` не обнуляет. В `compose.yaml` также временно включён хост `data-visualizer.kidev.uk`.

При отсутствии интернета дома PWA/интерфейс можно открыть по локальному адресу Home Dev (`http://<LAN-IP>:3001` или локальный DNS-адрес) — фронтенд и `/api` на одном origin, опрос донгла идёт по LAN напрямую без облака.

## 4. Деплой Amsterdam Prod

```bash
./scripts/deploy-prod.sh              # с локальной проверкой npm run check-sizes + npm test
./scripts/deploy-prod.sh --skip-verify # быстрый повторный выкат, если проверки уже пройдены
```

Что делает скрипт:
1. Создаёт `/opt/flux` на VPS с владельцем `ubuntu`.
2. Если `.env` на VPS ещё нет — генерирует его из локального `.env` (`LUX_ACCOUNT`, `LUX_PASSWORD`, `RELAY_TOKEN` и т.д.) и выставляет `FLUX_ROLE=prod`, `HOME_DONGLE_UPSTREAM_URL=https://flux-local.kidev.uk`, права `600`. Секреты передаются по stdin через SSH и не попадают в командную строку/логи.
3. Чисто синхронизирует `server/`, `shared/`, `src/`, `client/` через `tar | ssh` (не затирая `.env` и БД).
4. На VPS выполняет `docker compose -f compose.prod.yaml up -d --build` и проверяет health на `127.0.0.1:3002` (порт опубликован только на loopback VPS).

Локальный `.env` Home Dev содержит `RELAY_TOKEN` (случайный hex). Prod `.env` получает **тот же** `RELAY_TOKEN` — без совпадения токена relay-эндпоинты отвечают `404`.

## 5. Сборка и публикация Android APK

JDK 17 (Corretto) и Android SDK 34 установлены локально в `~/android-dev/` без root. GitHub Actions не используются.

```bash
./scripts/build-apk.sh     # первый раз создаёт release keystore android/flux-release.keystore и keystore.properties (gitignored!)
./scripts/publish-apk.sh   # собирает и загружает APK + assetlinks.json на Amsterdam Prod
```

- **Важно**: сохранить резервную копию `android/flux-release.keystore` и `android/keystore.properties` в безопасное место вне репозитория. Смена ключа ломает проверку TWA Digital Asset Links (в приложении появится адресная строка браузера) — при смене ключа обновляется `assetlinks.json` и `https://flux.kidev.uk/.well-known/assetlinks.json`.
- Скрипт пишет `assetlinks.json` с пакетом `com.flux.app` и SHA-256 сертификата. На Home Dev этот файл смонтирован в контейнер (`./assetlinks.json:/app/assetlinks.json:ro`), на Prod `publish-apk.sh` копирует его в `/opt/flux/assetlinks.json`. Маршрут читает файл при каждом запросе — перезапуск контейнера не нужен.
- Скачивание APK пользователями: `https://flux.kidev.uk/downloads/flux.apk` (ссылка также в `SettingsModal` по клику на иконку аккаунта `KI`). На телефоне `applicationId` новый (`com.flux.app`) — старое приложение/виджет `Luxpower АКБ` удалить, добавить виджет `Flux`, ввести логин/пароль в экране настройки виджета.
