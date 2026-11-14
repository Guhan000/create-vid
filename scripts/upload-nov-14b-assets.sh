#!/usr/bin/env bash
# Uploads the media for the second November 14 pair (/videos/ai-product-video
# and /videos/ai-animal) to R2 under assets/tools-assets/, then checks that every
# file the site references is live. Owner-run: it uses your own `wrangler
# login` through scripts/upload-content-assets.mjs, which never overwrites a
# file that's already live and sets the immutable cache header.
#
# Nothing here calls a paid API: the files are cut from clips already on R2
# (ffmpeg) and the two OG cards are drawn by Remotion. The pages also reuse
# files that are already live (3d-piggy-bank, 3d-talking-cat, fun-facts).
#
# Usage:
#   bash scripts/upload-nov-14b-assets.sh            render (if needed) + upload + check
#   bash scripts/upload-nov-14b-assets.sh --dry-run  list what would upload, upload nothing
set -euo pipefail

REPO="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$REPO/remotion/blog/out/tools-assets"
cd "$REPO"

FILES=(
  og/niche-ai-product-video.jpg
  og/niche-ai-animal.jpg
  niche/ai-product-video/perfume-commercial-web.mp4
  niche/ai-product-video/perfume-commercial.webp
  niche/ai-product-video/3d-avocado-mascot-web.mp4
  niche/ai-product-video/3d-avocado-mascot.webp
  niche/ai-animal/koi-dragon-web.mp4
  niche/ai-animal/koi-dragon.webp
  niche/ai-animal/fox-snow-web.mp4
  niche/ai-animal/fox-snow.webp
)

missing=0
for f in "${FILES[@]}"; do [[ -f "$OUT/$f" ]] || missing=1; done
if [[ "$missing" == 1 ]]; then
  echo "Some files aren't rendered yet; running: bash remotion/blog/render.sh nov-14b"
  bash remotion/blog/render.sh nov-14b
fi

if [[ "${1:-}" == "--dry-run" ]]; then
  node scripts/upload-content-assets.mjs --dry-run "${FILES[@]}"
  exit 0
fi

node scripts/upload-content-assets.mjs "${FILES[@]}"
npm run check:assets
