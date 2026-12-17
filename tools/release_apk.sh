#!/usr/bin/env bash
# Builds the release APK, signed with the release key. The key stays outside git: its path comes
# from $PANEL_KEYSTORE or from release.keystore=… in local.properties (not in git either).
# apksigner asks for its password, which is never stored. Every update must be signed with this
# same key.
# Usage: bash tools/release_apk.sh   → dist/PadelPuntoPanel-<version>.apk
set -euo pipefail
cd "$(dirname "$0")/.."
KS="${PANEL_KEYSTORE:-$(grep '^release.keystore=' local.properties 2>/dev/null | cut -d= -f2-)}"
[ -n "$KS" ] || { echo "Set PANEL_KEYSTORE or release.keystore=/path/to/key.jks in local.properties" >&2; exit 1; }
KS="${KS/#\~/$HOME}"
[ -f "$KS" ] || { echo "Release key not found: $KS" >&2; exit 1; }
SDK=$(grep '^sdk.dir=' local.properties | cut -d= -f2)
BT=$(find "$SDK/build-tools" -mindepth 1 -maxdepth 1 -type d | sort -V | tail -1)
VERSION=$(grep -oP 'versionName = "\K[^"]+' app/build.gradle.kts)
./gradlew -q assembleRelease
mkdir -p dist
OUT="dist/PadelPuntoPanel-$VERSION.apk"
"$BT/zipalign" -f -p 4 app/build/outputs/apk/release/app-release-unsigned.apk "$OUT"
"$BT/apksigner" sign --ks "$KS" --ks-key-alias fat-toni --v4-signing-enabled false "$OUT"
"$BT/apksigner" verify --print-certs "$OUT" | grep -E 'Signer #1 certificate (DN|SHA-256)'
echo "$OUT"
