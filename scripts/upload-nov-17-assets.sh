#!/usr/bin/env bash
# Uploads the media for the November 17 pair (/videos/ai-educational-video and
# /videos/ai-documentary) to R2 under assets/tools-assets/, then checks that
# every file the site references is live. Owner-run: it uses your own
# `wrangler login` through scripts/upload-content-assets.mjs, which never
# overwrites a file that's already live and sets the immutable cache header.
#
# Nothing here calls a paid API. The clips are cut with ffmpeg from showcase
# clips already on R2; the two OG cards are drawn by Remotion.
#
# Usage:
#   bash scripts/upload-nov-17-assets.sh            render (if needed) + upload + check
#   bash scripts/upload-nov-17-assets.sh --dry-run  list what would upload, upload nothing
#   bash scripts/upload-nov-17-assets.sh --render   re-render first, even if the files exist
set -euo pipefail

REPO="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$REPO/remotion/blog/out/tools-assets"
cd "$REPO"

FILES=(
  og/niche-ai-educational-video.jpg
  og/niche-ai-documentary.jpg
  niche/ai-educational-video/volcano-lesson-web.mp4
  niche/ai-educational-video/volcano-lesson.webp
  niche/ai-educational-video/pompeii-opener-web.mp4
  niche/ai-educational-video/pompeii-opener.webp
  niche/ai-educational-video/desert-climate-web.mp4
  niche/ai-educational-video/desert-climate.webp
  niche/ai-documentary/library-alexandria-web.mp4
  niche/ai-documentary/library-alexandria.webp
  niche/ai-documentary/atlantis-legend-web.mp4
  niche/ai-documentary/atlantis-legend.webp
  niche/ai-documentary/trojan-horse-web.mp4
  niche/ai-documentary/trojan-horse.webp
)

missing=0
for f in "${FILES[@]}"; do [[ -f "$OUT/$f" ]] || missing=1; done
if [[ "$missing" == 1 || "${1:-}" == "--render" ]]; then
  echo "Rendering: bash remotion/blog/render.sh nov-17"
  bash remotion/blog/render.sh nov-17
fi

echo "Files to upload:"
for f in "${FILES[@]}"; do printf '  %-52s %s\n' "$f" "$(du -h "$OUT/$f" | cut -f1)"; done

if [[ "${1:-}" == "--dry-run" ]]; then
  node scripts/upload-content-assets.mjs --dry-run "${FILES[@]}"
  exit 0
fi

node scripts/upload-content-assets.mjs "${FILES[@]}"
npm run check:assets
