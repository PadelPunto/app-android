#!/usr/bin/env bash
# Builds the release APK for GitHub, signed with the release key. The key stays outside git
# (default ~/Dokumente/Coding/Schlüssel/fat-toni.jks, the one key for all my apps, or $PANEL_KEYSTORE); apksigner asks for its password,
# which is never stored. Every update must be signed with this same key.
# Usage: bash tools/release_apk.sh   → dist/PadelPuntoPanel-<version>.apk
set -euo pipefail
cd "$(dirname "$0")/.."
KS="${PANEL_KEYSTORE:-$HOME/Dokumente/Coding/Schlüssel/fat-toni.jks}"
[ -f "$KS" ] || { echo "Release key not found: $KS" >&2; exit 1; }
SDK=$(grep '^sdk.dir=' local.properties | cut -d= -f2)
BT=$(ls -d "$SDK"/build-tools/* | sort -V | tail -1)
VERSION=$(grep -oP 'versionName = "\K[^"]+' app/build.gradle.kts)
./gradlew -q assembleRelease
mkdir -p dist
OUT="dist/PadelPuntoPanel-$VERSION.apk"
"$BT/zipalign" -f -p 4 app/build/outputs/apk/release/app-release-unsigned.apk "$OUT"
"$BT/apksigner" sign --ks "$KS" --ks-key-alias fat-toni --v4-signing-enabled false "$OUT"
"$BT/apksigner" verify --print-certs "$OUT" | grep -E 'Signer #1 certificate (DN|SHA-256)'
echo "$OUT"
