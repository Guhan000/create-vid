#!/usr/bin/env bash
# Uploads the media for the November 23 set (/videos/brainrot,
# /tools/short-film-script-generator, /blog/how-much-do-faceless-youtube-channels-make)
# to R2 under assets/tools-assets/, then checks that every file the site
# references is live. Owner-run: it uses your own `wrangler login` through
# scripts/upload-content-assets.mjs, which never overwrites a file that's
# already live and sets the immutable cache header.
#
# Nothing here calls a paid API or makes a new video: the brainrot page reuses
# four samples already on R2, and the social cards and the blog cover are
# drawn by Remotion (render.sh nov-23).
#
# Usage:
#   bash scripts/upload-nov-23-assets.sh           render (if needed) + upload + check
#   bash scripts/upload-nov-23-assets.sh --dry-run list what would upload, upload nothing
#   bash scripts/upload-nov-23-assets.sh --render   re-render first, even if the files exist
set -euo pipefail

REPO="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$REPO/remotion/blog/out/tools-assets"
cd "$REPO"

FILES=(
  og/niche-brainrot.jpg
  og/tool-short-film-script-generator.jpg
  og/blog-how-much-do-faceless-youtube-channels-make.jpg
  blog/how-much-do-faceless-youtube-channels-make/cover.mp4
  blog/how-much-do-faceless-youtube-channels-make/cover.webp
)

missing=0
for f in "${FILES[@]}"; do [[ -f "$OUT/$f" ]] || missing=1; done
if [[ "$missing" == 1 || "${1:-}" == "--render" ]]; then
  echo "Rendering: bash remotion/blog/render.sh nov-23"
  bash remotion/blog/render.sh nov-23
fi

echo "Files to upload:"
for f in "${FILES[@]}"; do printf '  %-62s %s\n' "$f" "$(du -h "$OUT/$f" | cut -f1)"; done

if [[ "${1:-}" == "--dry-run" ]]; then
  node scripts/upload-content-assets.mjs --dry-run "${FILES[@]}"
  exit 0
fi

node scripts/upload-content-assets.mjs "${FILES[@]}"
npm run check:assets
