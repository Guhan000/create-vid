#!/usr/bin/env bash
# Renders every launch visual in src/ to PNG under ../assets/ using headless Chrome.
# Usage: bash launch-kit/visuals/render.sh   (needs google-chrome + ImageMagick `convert`, and internet
# for Google Fonts and the sample posters on media.creatvid.com)
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
SRC="$HERE/src"
OUT="$HERE/../assets"
REPO="$HERE/../.."
CHROME="${CHROME:-google-chrome}"

mkdir -p "$OUT/gallery" "$OUT/social" "$OUT/logo"

# shot <src.html[#hash]> <width> <height> <out.png> [scale] [transparent]
shot() {
  local page="$1" w="$2" h="$3" out="$4" scale="${5:-1}" transparent="${6:-}"
  local bg=()
  [[ -n "$transparent" ]] && bg=(--default-background-color=00000000)
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --allow-file-access-from-files \
    --force-device-scale-factor="$scale" --window-size="$w,$h" --virtual-time-budget=10000 \
    "${bg[@]}" --screenshot="$out" "file://$SRC/$page" >/dev/null 2>&1
  echo "  ✓ ${out#"$OUT/"}"
}

echo "Gallery (1270x760 + @2x)"
for f in "$SRC"/gallery-*.html; do
  name="$(basename "$f" .html)"
  shot "$name.html" 1270 760 "$OUT/gallery/$name.png"
  shot "$name.html" 1270 760 "$OUT/gallery/$name@2x.png" 2
done

echo "Live landing screenshot"
"$CHROME" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --window-size=1270,760 \
  --virtual-time-budget=10000 --screenshot="$OUT/gallery/gallery-00-landing-live.png" https://creatvid.com >/dev/null 2>&1
echo "  ✓ gallery/gallery-00-landing-live.png"

echo "Social"
shot social-x-header.html 1500 500 "$OUT/social/x-header-1500x500.png"
shot social-linkedin-banner.html 1584 396 "$OUT/social/linkedin-banner-1584x396.png"
shot social-square-launch.html 1080 1080 "$OUT/social/launch-square-1080.png"
cp "$REPO/public/og/default.jpg" "$OUT/social/og-1200x630.jpg"
echo "  ✓ social/og-1200x630.jpg (copied from public/og/default.jpg)"

echo "Logo"
cp "$REPO/public/logo.png" "$OUT/logo/logo-1024.png"
cp "$REPO/public/logo-mark.svg" "$OUT/logo/logo-mark.svg"
cp "$REPO/public/creatvid-wordmark.svg" "$OUT/logo/wordmark.svg"
for s in 512 400 240 128; do
  convert "$REPO/public/logo.png" -resize "${s}x${s}" "$OUT/logo/logo-$s.png"
done
shot logo-on-dark.html 512 512 "$OUT/logo/logo-on-dark-512.png"
convert "$OUT/logo/logo-on-dark-512.png" -resize 240x240 "$OUT/logo/logo-on-dark-240.png"
shot wordmark.html 1200 320 "$OUT/logo/wordmark-light-text.png" 1 transparent
shot "wordmark.html#dark-text" 1200 320 "$OUT/logo/wordmark-dark-text.png" 1 transparent
echo "  ✓ logo sizes"

echo "Done → $OUT"
