#!/usr/bin/env bash
# Uploads the media for the November 21 Day 2 set (/blog/best-ai-ugc-video-generators,
# /blog/how-to-make-an-ai-short-film, /blog/best-ai-video-models)
# to R2 under assets/tools-assets/, then checks that every file the site
# references is live. Owner-run: it uses your own `wrangler login` through
# scripts/upload-content-assets.mjs, which never overwrites a file that's
# already live and sets the immutable cache header.
#
# Nothing here calls a paid API: the cover loops and social cards are drawn by
# Remotion (render.sh nov-21b).
#
# Usage:
#   bash scripts/upload-nov-21b-assets.sh           render (if needed) + upload + check
#   bash scripts/upload-nov-21b-assets.sh --dry-run list what would upload, upload nothing
#   bash scripts/upload-nov-21b-assets.sh --render   re-render first, even if the files exist
set -euo pipefail

REPO="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$REPO/remotion/blog/out/tools-assets"
cd "$REPO"

FILES=(
  og/blog-best-ai-ugc-video-generators.jpg
  blog/best-ai-ugc-video-generators/cover.mp4
  blog/best-ai-ugc-video-generators/cover.webp
  og/blog-how-to-make-an-ai-short-film.jpg
  blog/how-to-make-an-ai-short-film/cover.mp4
  blog/how-to-make-an-ai-short-film/cover.webp
  og/blog-best-ai-video-models.jpg
  blog/best-ai-video-models/cover.mp4
  blog/best-ai-video-models/cover.webp
)

missing=0
for f in "${FILES[@]}"; do [[ -f "$OUT/$f" ]] || missing=1; done
if [[ "$missing" == 1 || "${1:-}" == "--render" ]]; then
  echo "Rendering: bash remotion/blog/render.sh nov-21b"
  bash remotion/blog/render.sh nov-21b
fi

echo "Files to upload:"
for f in "${FILES[@]}"; do printf '  %-62s %s\n' "$f" "$(du -h "$OUT/$f" | cut -f1)"; done

if [[ "${1:-}" == "--dry-run" ]]; then
  node scripts/upload-content-assets.mjs --dry-run "${FILES[@]}"
  exit 0
fi

node scripts/upload-content-assets.mjs "${FILES[@]}"
npm run check:assets
