#!/usr/bin/env bash
# Uploads the media for the November 15 pair (/videos/ai-travel and
# /videos/ai-funny) to R2 under assets/tools-assets/, then checks that every
# file the site references is live. Owner-run: it uses your own `wrangler
# login` through scripts/upload-content-assets.mjs, which never overwrites a
# file that's already live and sets the immutable cache header.
#
# Nothing here calls a paid API: the clips are cut from showcase clips already
# on R2 (ffmpeg) and the two OG cards are drawn by Remotion. /videos/ai-funny
# also reuses a file that's already live (niche/ai-cartoon/3d-talking-cat).
#
# Usage:
#   bash scripts/upload-nov-15-assets.sh            render (if needed) + upload + check
#   bash scripts/upload-nov-15-assets.sh --dry-run  list what would upload, upload nothing
set -euo pipefail

REPO="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$REPO/remotion/blog/out/tools-assets"
cd "$REPO"

FILES=(
  og/niche-ai-travel.jpg
  og/niche-ai-funny.jpg
  niche/ai-travel/swiss-alps-train-web.mp4
  niche/ai-travel/swiss-alps-train.webp
  niche/ai-travel/great-pyramid-web.mp4
  niche/ai-travel/great-pyramid.webp
  niche/ai-funny/noir-parrot-web.mp4
  niche/ai-funny/noir-parrot.webp
  niche/ai-funny/cowboy-selfie-duel-web.mp4
  niche/ai-funny/cowboy-selfie-duel.webp
  niche/ai-funny/skeleton-guest-list-web.mp4
  niche/ai-funny/skeleton-guest-list.webp
)

missing=0
for f in "${FILES[@]}"; do [[ -f "$OUT/$f" ]] || missing=1; done
if [[ "$missing" == 1 ]]; then
  echo "Some files aren't rendered yet; running: bash remotion/blog/render.sh nov-15"
  bash remotion/blog/render.sh nov-15
fi

if [[ "${1:-}" == "--dry-run" ]]; then
  node scripts/upload-content-assets.mjs --dry-run "${FILES[@]}"
  exit 0
fi

node scripts/upload-content-assets.mjs "${FILES[@]}"
npm run check:assets
