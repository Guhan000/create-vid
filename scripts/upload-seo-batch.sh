#!/usr/bin/env bash
# Uploads one SEO batch's media to R2 under assets/tools-assets/, then checks
# that every file the site references is live. Replaces the per-day
# scripts/upload-<date>-assets.sh copies: each batch is now a manifest in
# scripts/seo-batches/<batch>.txt (written by the /seo-page skill).
#
# Owner-run: it uses your own `wrangler login` through
# scripts/upload-content-assets.mjs, which never overwrites a file that's
# already live and sets the immutable cache header.
#
# Manifest format (scripts/seo-batches/<batch>.txt):
#   # render: nov-23            ← render.sh target (optional; omit if nothing to render)
#   # pages: /videos/brainrot   ← free-text notes, ignored
#   og/niche-brainrot.jpg       ← one path per line, relative to tools-assets/
#
# Usage:
#   bash scripts/upload-seo-batch.sh <batch>             render (if files are missing) + upload + check
#   bash scripts/upload-seo-batch.sh <batch> --dry-run   list what would upload, upload nothing
#   bash scripts/upload-seo-batch.sh <batch> --render    re-render first, even if the files exist
#   bash scripts/upload-seo-batch.sh --list              show the manifests
set -euo pipefail

REPO="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$REPO/remotion/blog/out/tools-assets"
DIR="$REPO/scripts/seo-batches"
cd "$REPO"

if [[ "${1:-}" == "--list" || -z "${1:-}" ]]; then
  echo "Batches (scripts/seo-batches/):"
  for f in "$DIR"/*.txt; do [[ -e "$f" ]] && printf '  %-14s %s\n' "$(basename "$f" .txt)" "$(grep -m1 '^# pages:' "$f" | sed 's/^# pages: *//')"; done
  [[ -z "${1:-}" ]] && { echo; echo "Usage: bash scripts/upload-seo-batch.sh <batch> [--dry-run|--render]"; exit 1; }
  exit 0
fi

BATCH="$1"; MODE="${2:-}"
MANIFEST="$DIR/$BATCH.txt"
[[ -f "$MANIFEST" ]] || { echo "No manifest at scripts/seo-batches/$BATCH.txt (try --list)"; exit 1; }

TARGET="$(sed -n 's/^# *render: *//p' "$MANIFEST" | head -1 | tr -d '[:space:]')"
mapfile -t FILES < <(grep -v '^\s*#' "$MANIFEST" | sed 's/^[[:space:]]*//;s/[[:space:]]*$//' | grep -v '^$')
[[ ${#FILES[@]} -gt 0 ]] || { echo "Manifest $BATCH lists no files."; exit 1; }

missing=0
for f in "${FILES[@]}"; do [[ -f "$OUT/$f" ]] || missing=1; done
if [[ -n "$TARGET" && ( "$missing" == 1 || "$MODE" == "--render" ) ]]; then
  echo "Rendering: bash remotion/blog/render.sh $TARGET"
  bash remotion/blog/render.sh "$TARGET"
fi

echo "Files to upload ($BATCH):"
for f in "${FILES[@]}"; do
  if [[ -f "$OUT/$f" ]]; then printf '  %-70s %s\n' "$f" "$(du -h "$OUT/$f" | cut -f1)"
  else printf '  %-70s %s\n' "$f" "MISSING LOCALLY"; missing=2; fi
done
[[ "$missing" == 2 ]] && { echo "Some files weren't rendered. Fix the render target, then rerun."; exit 1; }

if [[ "$MODE" == "--dry-run" ]]; then
  node scripts/upload-content-assets.mjs --dry-run "${FILES[@]}"
  exit 0
fi

node scripts/upload-content-assets.mjs "${FILES[@]}"
npm run check:assets
