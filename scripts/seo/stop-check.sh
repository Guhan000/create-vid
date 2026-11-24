#!/usr/bin/env bash
# Claude Code Stop hook (.claude/settings.json). Before Claude ends a turn in
# which SEO page files changed, check the bookkeeping the playbook (§6 "After
# publishing") requires and that kept being forgotten:
#   1. docs/seo/CONTENT_QUEUE.md updated (keyword map + publish log)
#   2. new R2 asset references listed in a scripts/seo-batches/<batch>.txt manifest
# Fires at most once per stop (stop_hook_active guard), never blocks twice.
set -uo pipefail

input="$(cat)"
if printf '%s' "$input" | grep -q '"stop_hook_active"[[:space:]]*:[[:space:]]*true'; then exit 0; fi

cd "${CLAUDE_PROJECT_DIR:-$(dirname "$0")/../..}" 2>/dev/null || exit 0
git rev-parse --is-inside-work-tree >/dev/null 2>&1 || exit 0

SEO_RE='^(content/blog/|lib/content/|app/(tools|videos|for|compare|alternatives|blog)/)'
changed="$(git status --porcelain --untracked-files=all 2>/dev/null | awk '{print $NF}')"
seo="$(printf '%s\n' "$changed" | grep -E "$SEO_RE" | grep -v '^lib/content/assets\.ts$' || true)"
[[ -z "$seo" ]] && exit 0

problems=()
if ! printf '%s\n' "$changed" | grep -qx 'docs/seo/CONTENT_QUEUE.md'; then
  problems+=("SEO page files changed but docs/seo/CONTENT_QUEUE.md wasn't updated: add the keyword-map row and a Publish log row (or a 'Copy fix' / 'Refresh' row).")
fi

# New contentAssetUrl("...") / ogImage refs in the diff that no batch manifest lists.
added="$( { git diff -U0 -- $seo 2>/dev/null; for f in $seo; do git ls-files --error-unmatch "$f" >/dev/null 2>&1 || sed 's/^/+/' "$f"; done; } \
  | grep '^+' | grep -oE "contentAssetUrl\(\s*[\"'\`][^\"'\`\$]+|ogImage:\s*[\"'\`][^\"'\`\$]+|contentOgImage\(\s*[\"'\`][^\"'\`\$]+" \
  | sed -E "s/^contentAssetUrl\(\s*[\"'\`]//; s/^ogImage:\s*[\"'\`]/og\//; s/^contentOgImage\(\s*[\"'\`]/og\//; s/^\/+//" | sort -u)"
if [[ -n "$added" ]]; then
  listed="$(cat scripts/seo-batches/*.txt 2>/dev/null | grep -v '^\s*#' | sed 's/^[[:space:]]*//;s/[[:space:]]*$//')"
  unlisted=()
  while IFS= read -r a; do
    [[ -z "$a" ]] && continue
    # Files already live on R2 (reused samples) don't need a manifest: skip any the CDN serves.
    printf '%s\n' "$listed" | grep -qxF "$a" && continue
    code="$(curl -s -o /dev/null -w '%{http_code}' -I --max-time 4 "https://media.creatvid.com/assets/tools-assets/$a" 2>/dev/null || echo 000)"
    [[ "$code" == 200 ]] && continue
    unlisted+=("$a")
  done <<< "$added"
  if (( ${#unlisted[@]} )); then
    problems+=("New R2 asset references aren't live and aren't in any scripts/seo-batches/<batch>.txt manifest: ${unlisted[*]}. Add them to this batch's manifest so the owner can run bash scripts/upload-seo-batch.sh <batch>.")
  fi
fi

(( ${#problems[@]} )) || exit 0
reason="SEO bookkeeping check (scripts/seo/stop-check.sh): ${problems[*]} If this turn wasn't SEO work (or the owner said to skip it), say so in one line and stop."
# JSON-escape the reason.
esc="$(printf '%s' "$reason" | sed 's/\\/\\\\/g; s/"/\\"/g')"
printf '{"decision":"block","reason":"%s"}\n' "$esc"
exit 0
