#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
ASSETS="$ROOT_DIR/assets"
WWW_ICONS="$ROOT_DIR/www/icons"
ICONSET="$ASSETS/Pulse.iconset"
TMP_ICO="$ASSETS/.ico_tmp"

mkdir -p "$ASSETS" "$WWW_ICONS" "$ICONSET" "$TMP_ICO"

swift "$ROOT_DIR/scripts/generate-icons.swift" "$ASSETS"

for size in 16 32 128 256 512; do
  sips -z "$size" "$size" "$ASSETS/icon-macos.png" --out "$ICONSET/icon_${size}x${size}.png" >/dev/null
  double=$((size * 2))
  sips -z "$double" "$double" "$ASSETS/icon-macos.png" --out "$ICONSET/icon_${size}x${size}@2x.png" >/dev/null
done

iconutil -c icns "$ICONSET" -o "$ASSETS/icon.icns"
rm -rf "$ICONSET"

for size in 16 32 48 64 128 256; do
  sips -z "$size" "$size" "$ASSETS/icon.png" --out "$TMP_ICO/icon_${size}.png" >/dev/null
done
python3 "$ROOT_DIR/scripts/make-ico.py" "$ASSETS/icon.ico" \
  "$TMP_ICO/icon_16.png" \
  "$TMP_ICO/icon_32.png" \
  "$TMP_ICO/icon_48.png" \
  "$TMP_ICO/icon_64.png" \
  "$TMP_ICO/icon_128.png" \
  "$TMP_ICO/icon_256.png"
rm -rf "$TMP_ICO"

sips -z 512 512 "$ASSETS/icon.png" --out "$ASSETS/icon-512.png" >/dev/null
sips -z 192 192 "$ASSETS/icon.png" --out "$ASSETS/icon-192.png" >/dev/null
sips -z 180 180 "$ASSETS/icon-ios-fullbleed.png" --out "$ASSETS/apple-touch-icon.png" >/dev/null
sips -z 512 512 "$ASSETS/icon-ios-fullbleed.png" --out "$ASSETS/icon-maskable-512.png" >/dev/null

cp "$ASSETS/icon.svg" "$WWW_ICONS/icon.svg"
cp "$ASSETS/icon-512.png" "$WWW_ICONS/icon-512.png"
cp "$ASSETS/icon-192.png" "$WWW_ICONS/icon-192.png"
cp "$ASSETS/apple-touch-icon.png" "$WWW_ICONS/apple-touch-icon.png"
cp "$ASSETS/icon-maskable-512.png" "$WWW_ICONS/icon-maskable-512.png"

echo "All Pulse icons generated successfully."
