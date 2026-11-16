#!/usr/bin/env bash
# Uploads the media for the November 16 pair (/videos/ai-video-ads and
# /videos/ai-promo-video) to R2 under assets/tools-assets/, then checks that
# every file the site references is live. Owner-run: it uses your own
# `wrangler login` through scripts/upload-content-assets.mjs, which never
# overwrites a file that's already live and sets the immutable cache header.
#
# Nothing here calls a paid API. The clips are cut with ffmpeg from your own
# UGC product ad (tmp/ugc-test/*.mp4, or UGC_SRC=/path/to/ad.mp4) and from
# showcase clips already on R2; the two OG cards are drawn by Remotion.
#
# Usage:
#   bash scripts/upload-nov-16-assets.sh            render (if needed) + upload + check
#   bash scripts/upload-nov-16-assets.sh --dry-run  list what would upload, upload nothing
#   bash scripts/upload-nov-16-assets.sh --render   re-render first, even if the files exist
set -euo pipefail

REPO="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$REPO/remotion/blog/out/tools-assets"
cd "$REPO"

FILES=(
  og/niche-ai-video-ads.jpg
  og/niche-ai-promo-video.jpg
  niche/ai-video-ads/sneaker-ugc-ad-web.mp4
  niche/ai-video-ads/sneaker-ugc-ad.webp
  niche/ai-video-ads/sneaker-3d-shot-web.mp4
  niche/ai-video-ads/sneaker-3d-shot.webp
  niche/ai-promo-video/bakery-brand-story-web.mp4
  niche/ai-promo-video/bakery-brand-story.webp
  niche/ai-promo-video/street-food-teaser-web.mp4
  niche/ai-promo-video/street-food-teaser.webp
  niche/ai-promo-video/sneaker-launch-shot-web.mp4
  niche/ai-promo-video/sneaker-launch-shot.webp
)

missing=0
for f in "${FILES[@]}"; do [[ -f "$OUT/$f" ]] || missing=1; done
if [[ "$missing" == 1 || "${1:-}" == "--render" ]]; then
  echo "Rendering: bash remotion/blog/render.sh nov-16"
  bash remotion/blog/render.sh nov-16
fi

echo "Files to upload:"
for f in "${FILES[@]}"; do printf '  %-52s %s\n' "$f" "$(du -h "$OUT/$f" | cut -f1)"; done

if [[ "${1:-}" == "--dry-run" ]]; then
  node scripts/upload-content-assets.mjs --dry-run "${FILES[@]}"
  exit 0
fi

node scripts/upload-content-assets.mjs "${FILES[@]}"
npm run check:assets
