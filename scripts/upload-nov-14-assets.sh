#!/usr/bin/env bash
# Uploads the media for the November 14 pages (/for/tiktok and
# /videos/ai-cartoon) to R2 under assets/tools-assets/, then checks that every
# file the site references is live. Owner-run: it uses your own `wrangler
# login` through scripts/upload-content-assets.mjs, which never overwrites a
# file that's already live and sets the immutable cache header.
#
# Nothing here calls a paid API: the files are cut from clips already on R2
# (ffmpeg) and the two OG cards are drawn by Remotion.
#
# Usage:
#   bash scripts/upload-nov-14-assets.sh            render (if needed) + upload + check
#   bash scripts/upload-nov-14-assets.sh --dry-run  list what would upload, upload nothing
set -euo pipefail

REPO="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$REPO/remotion/blog/out/tools-assets"
cd "$REPO"

FILES=(
  og/for-tiktok.jpg
  og/niche-ai-cartoon.jpg
  for/tiktok/ugc-product-ad-web.mp4
  for/tiktok/ugc-product-ad.webp
  for/tiktok/gameplay-reddit-story-web.mp4
  for/tiktok/gameplay-reddit-story.webp
  for/tiktok/3d-piggy-bank-web.mp4
  for/tiktok/3d-piggy-bank.webp
  niche/ai-cartoon/3d-talking-cat-web.mp4
  niche/ai-cartoon/3d-talking-cat.webp
  niche/ai-cartoon/3d-glass-planet-web.mp4
  niche/ai-cartoon/3d-glass-planet.webp
)

missing=0
for f in "${FILES[@]}"; do [[ -f "$OUT/$f" ]] || missing=1; done
if [[ "$missing" == 1 ]]; then
  echo "Some files aren't rendered yet; running: bash remotion/blog/render.sh nov-14"
  bash remotion/blog/render.sh nov-14
fi

if [[ "${1:-}" == "--dry-run" ]]; then
  node scripts/upload-content-assets.mjs --dry-run "${FILES[@]}"
  exit 0
fi

node scripts/upload-content-assets.mjs "${FILES[@]}"
npm run check:assets
