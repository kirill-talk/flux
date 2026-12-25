# Flux Android (`com.flux.app`) — WebView PWA + Widget in One App

One APK combines:
- **PWA inside a fullscreen WebView** (`MainActivity`) loaded from `BuildConfig.FLUX_BASE_URL` (configured via `flux.baseUrl` in `android/local.properties`, `FLUX_APP_URL` env, or `PROD_PUBLIC_URL` from `.env` via `build-apk.sh`). The entire UI matches the mobile web app and **updates remotely on every web deploy** — reinstalling the APK is not required. Session cookies live in the system `CookieManager`; a retry button is shown if the network is unreachable on startup. (An earlier TWA via `TwaLauncher` could leave users stuck on `Loading energy telemetry` on HyperOS/MIUI launchers — replaced with the embedded WebView.)
- **Native home-screen widget** (4×1 and adaptive 4×2): SOC with a mini-bar, ETA, grid status, update time with a `↻` refresh button, estimated grid-restore time, and a 24-hour outage schedule strip with a current-time marker.

## Build and tests (local, no GitHub Actions)

Requires JDK 17 and Android SDK 34 (on the dev machine installed rootless in `~/android-dev/jdk17` and `~/android-dev/sdk`).

```bash
# The script verifies/creates the release key (android/flux-release.keystore — DO NOT COMMIT, keep a backup!),
# writes gitignored android/local.properties URLs from .env, generates ../assetlinks.json,
# runs unit tests, and builds a signed APK.
../scripts/build-apk.sh

# Publish APK and assetlinks.json to Cloud Prod:
../scripts/publish-apk.sh
```

Manual Gradle invocation (URLs default to placeholders unless set in `android/local.properties` or env):

```bash
export JAVA_HOME=$HOME/android-dev/jdk17
export ANDROID_HOME=$HOME/android-dev/sdk
./gradlew testDebugUnitTest assembleRelease
```

Signed APK: `app/build/outputs/apk/release/app-release.apk` (also copied to `../downloads/flux.apk` by `build-apk.sh`).

## Module structure (all files ≤ 400 lines)

- `MainActivity` — fullscreen WebView PWA (`BuildConfig.FLUX_BASE_URL`) with a smooth splash and retry button on network errors. Accepts `extra_launch_path` (`overview`, `uptime`, etc.) and switches the corresponding PWA hash route without a full page reload.
- `BatteryWidgetProvider` — thin `AppWidgetProvider` facade.
- `WidgetRenderer`, `WidgetStripBitmap`, `WidgetPalette`, `WidgetIntents`, `WidgetWorkScheduler` — rendering, Canvas strip, color schemes, PendingIntents, and WorkManager scheduling.
- `ui/WidgetConfigureActivity` — widget settings screen (shown when adding the widget): Luxpower login/password (encrypted via Android Keystore in `CredentialsStore`), proxy URL (`${BuildConfig.FLUX_BASE_URL}/api` by session cookie or legacy `x-lux-cookie`) or a direct Luxpower Cloud connection toggle, outage group and source mode, and background refresh interval.

## Installing on a phone

The `applicationId` is `com.flux.app` — remove any legacy app/widget package first, then install the new `flux.apk` (allowing install from unknown sources), add the **Flux** widget to the home screen, and enter login/password once in its configuration screen.

For TWA/App Links verification without a browser address bar, the APK must be signed with the key whose SHA-256 fingerprint is published in `assetlinks.json` served at `https://<prod-domain>/.well-known/assetlinks.json`.
