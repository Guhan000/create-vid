#!/usr/bin/env bash
# Uploads the media for the second November 17 pair (/for/instagram-reels and
# /videos/ai-finance) to R2 under assets/tools-assets/, then checks that
# every file the site references is live. Owner-run: it uses your own
# `wrangler login` through scripts/upload-content-assets.mjs, which never
# overwrites a file that's already live and sets the immutable cache header.
#
# Nothing here calls a paid API. The clips are cut with ffmpeg from showcase
# clips already on R2; the two OG cards are drawn by Remotion.
#
# Usage:
#   bash scripts/upload-nov-17c-assets.sh            render (if needed) + upload + check
#   bash scripts/upload-nov-17c-assets.sh --dry-run  list what would upload, upload nothing
#   bash scripts/upload-nov-17c-assets.sh --render   re-render first, even if the files exist
set -euo pipefail

REPO="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$REPO/remotion/blog/out/tools-assets"
cd "$REPO"

FILES=(
  og/for-instagram-reels.jpg
  og/niche-ai-finance.jpg
  for/instagram-reels/motivation-reel-web.mp4
  for/instagram-reels/motivation-reel.webp
  for/instagram-reels/knight-dragon-web.mp4
  for/instagram-reels/knight-dragon.webp
  for/instagram-reels/dragon-egg-web.mp4
  for/instagram-reels/dragon-egg.webp
  niche/ai-finance/piggy-bank-pay-yourself-first-web.mp4
  niche/ai-finance/piggy-bank-pay-yourself-first.webp
)

missing=0
for f in "${FILES[@]}"; do [[ -f "$OUT/$f" ]] || missing=1; done
if [[ "$missing" == 1 || "${1:-}" == "--render" ]]; then
  echo "Rendering: bash remotion/blog/render.sh nov-17c"
  bash remotion/blog/render.sh nov-17c
fi

echo "Files to upload:"
for f in "${FILES[@]}"; do printf '  %-52s %s\n' "$f" "$(du -h "$OUT/$f" | cut -f1)"; done

if [[ "${1:-}" == "--dry-run" ]]; then
  node scripts/upload-content-assets.mjs --dry-run "${FILES[@]}"
  exit 0
fi

node scripts/upload-content-assets.mjs "${FILES[@]}"
npm run check:assets
