#!/usr/bin/env bash
# Renders the blog motion graphics to small web-ready files, laid out like the
# R2 folder they're served from (assets/tools-assets/, see lib/content/assets.ts).
# Output goes to remotion/blog/out/ (git-ignored); upload its contents to R2 as-is.
# Usage: bash remotion/blog/render.sh   (needs internet for fonts + the R2 gameplay clip,
# and ImageMagick `convert` for the poster/OG conversions)
set -euo pipefail

REPO="$(cd "$(dirname "$0")/../.." && pwd)"
DEST="$REPO/remotion/blog/out/tools-assets"
OUT="$DEST/blog/reddit-story-videos"
OG="$DEST/og"
ENTRY="$REPO/remotion/blog/index.tsx"
TMP="$(mktemp -d)"
mkdir -p "$OUT" "$OG"

cd "$REPO"
# The raw R2 clip is ~65 MB; fetch it once and cut a light 9s, 540px-wide copy.
CLIP_URL="https://media.creatvid.com/gameplay/minecraft/minecraft_1_9-16.mp4"
curl -sSL "$CLIP_URL" -o "$TMP/raw.mp4"
npx remotion ffmpeg -y -loglevel error -ss 3 -t 9 -i "$TMP/raw.mp4" -vf scale=540:-2 -an \
  -c:v libx264 -crf 23 -preset veryfast "$TMP/gameplay.mp4"
PROPS='{"gameplaySrc":"gameplay.mp4"}'
# H.264 for universal playback; high CRF + no audio keeps the loop small.
npx remotion render "$ENTRY" RedditStoryCover "$OUT/anatomy.mp4" --public-dir="$TMP" --props="$PROPS" \
  --codec=h264 --crf=28 --muted --pixel-format=yuv420p --x264-preset=slow
npx remotion still "$ENTRY" RedditStoryCover "$TMP/poster.png" --frame=64 --public-dir="$TMP" --props="$PROPS"

convert "$TMP/poster.png" -quality 82 "$OUT/anatomy.webp"
convert "$TMP/poster.png" -resize 1200x675 -gravity center -crop 1200x630+0+0 +repage -quality 85 \
  "$OG/blog-reddit-story-videos.jpg"
rm -rf "$TMP"
ls -lh "$OUT" "$OG/blog-reddit-story-videos.jpg"
echo "Upload to R2 under assets/tools-assets/ (same relative paths as $DEST)."
echo "Use a new file name when replacing a published file, then update lib/content/blog.ts."
