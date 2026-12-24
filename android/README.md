# Flux Android (`com.flux.app`) — TWA + виджет в одном приложении

Один APK объединяет:
- **PWA внутри полноэкранного WebView** (`MainActivity`) с адреса `https://flux.kidev.uk`. Весь интерфейс совпадает с мобильной версией сайта и **обновляется удалённо при деплое веб-клиента** — переустановка APK не требуется. Сессионные cookies живут в системном `CookieManager`, при потере сети на старте показывается кнопка «Повторити». (TWA через `TwaLauncher` ранее могла оставлять пользователя на стартовом экране `Loading energy telemetry` на лаунчерах HyperOS/MIUI — переведено на встроенный WebView.)
- **Нативный виджет рабочего стола** (4×1 и адаптивный 4×2): SOC с мини-полоской, ETA (`~9г 11хв` / заряд), статус сети (`Немає з HH:mm` / `Світло є`), время обновления с кнопкой `↻`, время включения `Увімк. ~HH:mm` и полоса расписания на сутки с маркером текущего времени.

## Сборка и тесты (локально, без GitHub Actions)

Требуются JDK 17 и Android SDK 34 (на машине разработки уже установлены rootless в `~/android-dev/jdk17` и `~/android-dev/sdk`).

```bash
# Скрипт сам проверит/создаст релизный ключ (android/flux-release.keystore — НЕ КОММИТИТЬ, сохранить бэкап!),
# сгенерирует ../assetlinks.json, прогонит unit-тесты и соберёт подписанный APK.
../scripts/build-apk.sh

# Публикация APK и assetlinks.json на Amsterdam Prod:
../scripts/publish-apk.sh
```

Ручной запуск Gradle:

```bash
export JAVA_HOME=$HOME/android-dev/jdk17
export ANDROID_HOME=$HOME/android-dev/sdk
./gradlew testDebugUnitTest assembleRelease
```

Подписанный APK: `app/build/outputs/apk/release/app-release.apk` (также копируется в `../downloads/flux.apk`).

## Устройство модулей (все файлы ≤ 400 строк)

- `MainActivity` — полноэкранный WebView PWA (`https://flux.kidev.uk`) с плавным сплэшем и кнопкой повтора при ошибке сети. Принимает `extra_launch_path` (`overview`, `uptime` и т.д.) и переключает соответствующий hash-маршрут PWA без перезагрузки страницы.
- `BatteryWidgetProvider` — тонкий фасад `AppWidgetProvider`.
- `WidgetRenderer`, `WidgetStripBitmap`, `WidgetPalette`, `WidgetIntents`, `WidgetWorkScheduler` — отрисовка, Canvas-полоса, цветовые схемы, PendingIntent и WorkManager.
- `ui/WidgetConfigureActivity` — экран настроек виджета (при добавлении виджета на экран): логин/пароль Luxpower (шифруются в Android Keystore через `CredentialsStore`), URL прокси (`https://flux.kidev.uk/api` по сессионной cookie или старый `x-lux-cookie`) либо переключатель прямого подключения к Luxpower Cloud, очередь отключений и интервал фонового обновления.

## Установка на телефон

`applicationId` изменился на `com.flux.app` — старое приложение `Luxpower АКБ` и его виджет нужно удалить, затем установить новый `flux.apk` (разрешив установку из источника), добавить виджет **Flux** на рабочий стол и один раз ввести логин/пароль в окне его настройки.

Для полноэкранного TWA без адресной строки пакет должен быть подписан ключом, чей SHA-256 отпечаток записан в `assetlinks.json`, доступном на `https://flux.kidev.uk/.well-known/assetlinks.json`.
