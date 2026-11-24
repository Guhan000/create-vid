# Assets: render locally, owner uploads with one command

Everything here is free (Remotion + ffmpeg + ImageMagick). Nothing calls a paid API.

## Where files go (R2 `assets/tools-assets/`, served at `https://media.creatvid.com/assets/tools-assets/`)

| Asset | Path | Spec |
|---|---|---|
| OG card | `og/<type>-<slug>.jpg` (`niche-`, `blog-`, `tool-`, `for-`, `compare-`, `alternatives-`) | 1200×630 jpg, q85 |
| Blog cover | `blog/<slug>/cover.mp4` + `cover.webp` | 1280×720, H.264, muted, ≤ 1.5 MB, frame 0 complete |
| Niche / platform sample | `niche/<slug>/<name>-web.mp4` + `<name>.webp` · `for/<slug>/…` | 540 px wide, 9:16, ≤ 1.5 MB, poster ≤ 60 KB |
| In-post visual | `blog/<slug>/<name>.mp4|webp` | loop: frame 0 complete, only inner content cycles |

Reference them with `contentAssetUrl("niche/<slug>/<name>-web.mp4")` and `ogImage: "<file>.jpg"`; `npm run check:assets` finds both.

## Render steps

1. **Sample clips from showcase** (no new renders): `node scripts/seo/clip-ledger.mjs --unused` (or the full table), then frame-check the candidate:
   ```bash
   mkdir -p "$SCRATCH/frames" && curl -sSfL "https://media.creatvid.com/assets/showcase/<path>.mp4?v=1" -o "$SCRATCH/frames/c.mp4"
   ffmpeg -loglevel error -i "$SCRATCH/frames/c.mp4" -vf fps=2,scale=270:-2 "$SCRATCH/frames/f%02d.png"
   ```
   Read the frames; pick a start/end that avoids caption slips or shaky claims.
2. **Remotion compositions** in `remotion/blog/<Mon><DD>Covers.tsx` (copy the newest Covers file's structure, tokens from `theme.ts`), registered in `remotion/blog/index.tsx` (`<Still … width={1200} height={630}>` for OG, `<Composition … width={1280} height={720}>` for covers). OG cards that show sample posters read them with `--public-dir="$DEST"` after the cuts.
3. **render.sh block** (add the target to the usage comment too):
   ```bash
   if [[ "$WHAT" == all || "$WHAT" == nov-24 ]]; then
     # <pages>. No paid API calls. <why each cut starts/ends where it does>
     web_cut landing/modes/modes-moving niche/ai-x/sample-one 0.4 full mute -
     web_cut landing/results/res-gameplay niche/ai-x/sample-two 0.3 6 sound pad
     og_card AiXOg "$DEST/og/niche-ai-x.jpg" --public-dir="$DEST"
     video AiXCover "$DEST/blog/<slug>/cover.mp4"
     poster AiXCover 0 "$DEST/blog/<slug>/cover.webp"
     og_from_cover AiXCover 0 "$DEST/og/blog-<slug>.jpg"
   fi
   ```
   `web_cut <showcase path> <dest no ext> <start s> <end s|full> <sound|mute> <pad|crop|->` — `pad` for 1:1 / 4:5 sources, `crop` for 9:14.
4. `bash remotion/blog/render.sh nov-24`, then check: `du -h` every file, Read each poster and OG image to look at it.
5. **Manifest** `scripts/seo-batches/nov-24.txt`:
   ```
   # render: nov-24
   # pages: /videos/ai-x, /blog/<slug>
   og/niche-ai-x.jpg
   niche/ai-x/sample-one-web.mp4
   niche/ai-x/sample-one.webp
   ```
   Only files that aren't live yet (reused live samples need no line).
6. **Owner runs:** `bash scripts/upload-seo-batch.sh nov-24` (add `--dry-run` to preview). It renders if files are missing, uploads with the immutable cache header via their wrangler login, never overwrites, then runs `npm run check:assets`. Don't merge while that reports MISSING.

## Replacing a live file
Render under a new name (`cover-v2.mp4`), upload, `npm run check:assets`, then change the reference. Showcase clips themselves are cache-busted by `SHOWCASE_VERSION`.
