#!/usr/bin/env bash
# Uploads the media for the second November 17 set (/blog/horizontal-to-vertical-video,
# /blog/youtube-monetization-requirements and /tools/aspect-ratio-calculator)
# to R2 under assets/tools-assets/, then checks that every file the site
# references is live. Owner-run: it uses your own `wrangler login` through
# scripts/upload-content-assets.mjs, which never overwrites a file that's
# already live and sets the immutable cache header.
#
# Nothing here calls a paid API: the two cover loops and three social cards
# are drawn by Remotion (render.sh nov-17b).
#
# Usage:
#   bash scripts/upload-nov-17b-assets.sh            render (if needed) + upload + check
#   bash scripts/upload-nov-17b-assets.sh --dry-run  list what would upload, upload nothing
#   bash scripts/upload-nov-17b-assets.sh --render   re-render first, even if the files exist
set -euo pipefail

REPO="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$REPO/remotion/blog/out/tools-assets"
cd "$REPO"

FILES=(
  og/blog-horizontal-to-vertical-video.jpg
  og/blog-youtube-monetization-requirements.jpg
  og/tool-aspect-ratio-calculator.jpg
  blog/horizontal-to-vertical-video/cover.mp4
  blog/horizontal-to-vertical-video/cover.webp
  blog/youtube-monetization-requirements/cover.mp4
  blog/youtube-monetization-requirements/cover.webp
)

missing=0
for f in "${FILES[@]}"; do [[ -f "$OUT/$f" ]] || missing=1; done
if [[ "$missing" == 1 || "${1:-}" == "--render" ]]; then
  echo "Rendering: bash remotion/blog/render.sh nov-17b"
  bash remotion/blog/render.sh nov-17b
fi

echo "Files to upload:"
for f in "${FILES[@]}"; do printf '  %-52s %s\n' "$f" "$(du -h "$OUT/$f" | cut -f1)"; done

if [[ "${1:-}" == "--dry-run" ]]; then
  node scripts/upload-content-assets.mjs --dry-run "${FILES[@]}"
  exit 0
fi

node scripts/upload-content-assets.mjs "${FILES[@]}"
npm run check:assets
