#!/usr/bin/env bash
# Builds a signed Flux release APK locally (no GitHub Actions) and generates assetlinks.json + downloads/version.json.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ANDROID_DIR="$ROOT_DIR/android"
KEYSTORE_FILE="$ANDROID_DIR/flux-release.keystore"
KEYS_PROPS="$ANDROID_DIR/keystore.properties"

export JAVA_HOME="${JAVA_HOME:-$HOME/android-dev/jdk17}"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/android-dev/sdk}"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export PATH="$JAVA_HOME/bin:$PATH"

if ! command -v java >/dev/null 2>&1 && [ ! -x "$JAVA_HOME/bin/java" ]; then
  echo "ERROR: JDK 17 not found. Set JAVA_HOME or install JDK into $HOME/android-dev/jdk17" >&2
  exit 1
fi
if [ ! -x "$JAVA_HOME/bin/java" ] && command -v java >/dev/null 2>&1; then
  export JAVA_HOME="$(dirname "$(dirname "$(readlink -f "$(command -v java)")")")"
  export PATH="$JAVA_HOME/bin:$PATH"
fi

cd "$ROOT_DIR"
npm run check-sizes

# Create a persistent local release key once and store credentials in gitignored keystore.properties
if [ ! -f "$KEYS_PROPS" ]; then
  if [ ! -f "$KEYSTORE_FILE" ]; then
    STORE_PASS="$(openssl rand -hex 16 2>/dev/null || head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n')"
    echo "Generating new release keystore at $KEYSTORE_FILE (BACK IT UP SECURELY!)"
    "$JAVA_HOME/bin/keytool" -genkeypair -v \
      -keystore "$KEYSTORE_FILE" -alias flux -keyalg RSA -keysize 2048 -validity 10000 \
      -storepass "$STORE_PASS" -keypass "$STORE_PASS" \
      -dname "CN=Flux, OU=Mobile, O=Flux, L=Dnipro, ST=Dnipro, C=UA" >/dev/null
    cat > "$KEYS_PROPS" <<EOF
storeFile=$KEYSTORE_FILE
storePassword=$STORE_PASS
keyAlias=flux
keyPassword=$STORE_PASS
EOF
  else
    echo "ERROR: $KEYSTORE_FILE exists but $KEYS_PROPS is missing. Restore keystore.properties." >&2
    exit 1
  fi
  chmod 600 "$KEYS_PROPS" "$KEYSTORE_FILE"
fi

STORE_PASS="$(grep '^storePassword=' "$KEYS_PROPS" | cut -d= -f2-)"
ALIAS="$(grep '^keyAlias=' "$KEYS_PROPS" | cut -d= -f2-)"

SHA256="$( "$JAVA_HOME/bin/keytool" -list -v -keystore "$KEYSTORE_FILE" -alias "$ALIAS" -storepass "$STORE_PASS" 2>/dev/null | grep -m1 'SHA256:' | sed -E 's/.*SHA256:[[:space:]]*//' )"
cat > "$ROOT_DIR/assetlinks.json" <<EOF
[{
  "relation": ["delegate_permission/common.handle_all_urls"],
  "target": {
    "namespace": "android_app",
    "package_name": "com.flux.app",
    "sha256_cert_fingerprints": ["$SHA256"]
  }
}]
EOF
echo "assetlinks.json written for fingerprint: $SHA256"

cd "$ANDROID_DIR"
chmod +x ./gradlew
./gradlew --no-daemon -Dkotlin.compiler.execution.strategy=in-process testDebugUnitTest assembleRelease
cd "$ROOT_DIR"

mkdir -p "$ROOT_DIR/downloads"
cp "$ANDROID_DIR/app/build/outputs/apk/release/app-release.apk" "$ROOT_DIR/downloads/flux.apk"

node --input-type=module -e '
import fs from "node:fs";
import crypto from "node:crypto";
const gradle = fs.readFileSync("android/app/build.gradle", "utf8");
const vc = Number(gradle.match(/versionCode\s+(\d+)/)?.[1] || 1);
const vn = gradle.match(/versionName\s+["\x27]([^"\x27]+)["\x27]/)?.[1] || "2.0.0";
const buf = fs.readFileSync("downloads/flux.apk");
const meta = { versionCode: vc, versionName: vn, sizeBytes: buf.length, sha256: crypto.createHash("sha256").update(buf).digest("hex"), builtAt: new Date().toISOString() };
fs.writeFileSync("downloads/version.json", JSON.stringify(meta, null, 2) + "\n");
console.log("Built downloads/flux.apk:", meta);
'
