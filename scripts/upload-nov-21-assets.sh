#!/usr/bin/env bash
# Uploads the media for the November 21 set (/blog/best-reddit-story-video-generators,
# /blog/best-faceless-video-generators, /blog/ai-fruit-drama, /alternatives/arcads)
# to R2 under assets/tools-assets/, then checks that every file the site
# references is live. Owner-run: it uses your own `wrangler login` through
# scripts/upload-content-assets.mjs, which never overwrites a file that's
# already live and sets the immutable cache header.
#
# Nothing here calls a paid API: the cover loop and social card are drawn by
# Remotion, and CreatVid's sample is an ffmpeg web copy of a live landing clip
# (render.sh nov-21).
#
# Usage:
#   bash scripts/upload-nov-21-assets.sh            render (if needed) + upload + check
#   bash scripts/upload-nov-21-assets.sh --dry-run  list what would upload, upload nothing
#   bash scripts/upload-nov-21-assets.sh --render   re-render first, even if the files exist
#
# The AI fruit drama clip is separate (a paid Seedance take you preview first):
#   node scripts/generate-fruit-drama-clip.mjs upload
set -euo pipefail

REPO="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$REPO/remotion/blog/out/tools-assets"
cd "$REPO"

FILES=(
  og/blog-best-reddit-story-video-generators.jpg
  blog/best-reddit-story-video-generators/cover.mp4
  blog/best-reddit-story-video-generators/cover.webp
  blog/best-reddit-story-video-generators/creatvid-gameplay.mp4
  blog/best-reddit-story-video-generators/creatvid-gameplay.webp
  og/blog-best-faceless-video-generators.jpg
  blog/best-faceless-video-generators/cover.mp4
  blog/best-faceless-video-generators/cover.webp
  og/blog-ai-fruit-drama.jpg
  blog/ai-fruit-drama/cover-v2.mp4
  blog/ai-fruit-drama/cover-v2.webp
  og/alternatives-arcads.jpg
)

missing=0
for f in "${FILES[@]}"; do [[ -f "$OUT/$f" ]] || missing=1; done
if [[ "$missing" == 1 || "${1:-}" == "--render" ]]; then
  echo "Rendering: bash remotion/blog/render.sh nov-21"
  bash remotion/blog/render.sh nov-21
fi

echo "Files to upload:"
for f in "${FILES[@]}"; do printf '  %-62s %s\n' "$f" "$(du -h "$OUT/$f" | cut -f1)"; done

if [[ "${1:-}" == "--dry-run" ]]; then
  node scripts/upload-content-assets.mjs --dry-run "${FILES[@]}"
  exit 0
fi

node scripts/upload-content-assets.mjs "${FILES[@]}"
npm run check:assets
