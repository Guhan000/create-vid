#!/usr/bin/env bash
# Renders the blog / SEO-page motion graphics to small web-ready files, laid
# out like the R2 folder they're served from (assets/tools-assets/, see
# lib/content/assets.ts). Output goes to remotion/blog/out/ (git-ignored);
# upload its contents to R2 as-is.
#
# Usage: bash remotion/blog/render.sh [all|reddit|horror|shorts|hooks|faceless|motivation|niches-2|channel-ideas|ideas-posts|oct-11|true-crime|tiktok|oct-15|oct-16|oct-17|oct-18|oct-21|oct-22|oct-23|oct-25|oct-27|vertical-video|thumbnails|oct-29|oct-30|nov-08|nov-10|nov-11|nov-12|nov-14|nov-14b|nov-15|nov-16|nov-17|nov-17b|nov-17c|nov-21|nov-21b|nov-23|nov-24|nov-25|nov-27|nov-29]   (default: all)
# Needs internet (fonts, the R2 gameplay clip) and ImageMagick `convert`.
set -euo pipefail

REPO="$(cd "$(dirname "$0")/../.." && pwd)"
DEST="$REPO/remotion/blog/out/tools-assets"
ENTRY="$REPO/remotion/blog/index.tsx"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
WHAT="${1:-all}"
cd "$REPO"

# H.264 for universal playback; high CRF + no audio keeps loops small.
video() { # <composition> <out.mp4> [extra remotion flags...]
  local comp="$1" out="$2"; shift 2
  mkdir -p "$(dirname "$out")"
  npx remotion render "$ENTRY" "$comp" "$out" --codec=h264 --crf=28 --muted --pixel-format=yuv420p --x264-preset=slow "$@"
}
poster() { # <composition> <frame> <out.webp> [extra flags...]
  local comp="$1" frame="$2" out="$3"; shift 3
  mkdir -p "$(dirname "$out")"
  npx remotion still "$ENTRY" "$comp" "$TMP/still.png" --frame="$frame" "$@"
  convert "$TMP/still.png" -quality 82 "$out"
}
og_from_cover() { # <composition> <frame> <out.jpg> [extra flags...]  (1280x720 → 1200x630)
  local comp="$1" frame="$2" out="$3"; shift 3
  mkdir -p "$(dirname "$out")"
  npx remotion still "$ENTRY" "$comp" "$TMP/og.png" --frame="$frame" "$@"
  convert "$TMP/og.png" -resize 1200x675 -gravity center -crop 1200x630+0+0 +repage -quality 85 "$out"
}

# Shared helpers for new batches (the /seo-page skill uses these; older
# batches keep their own copies below). Need system ffmpeg on PATH: Remotion's
# bundled ffmpeg has no blur/overlay filters, which `pad` uses.
small_poster() { # <web mp4> <out.webp>  first frame, kept ≤ 60 KB (playbook §6)
  ffmpeg -y -loglevel error -i "$1" -frames:v 1 "$TMP/poster.png"
  local q size
  for size in 540 432; do
    for q in 72 62 52; do
      convert "$TMP/poster.png" -resize "${size}x" -quality "$q" "$2"
      if (( $(stat -c%s "$2") <= 61440 )); then return 0; fi
    done
  done
  echo "warning: $2 is still over 60 KB"
}
web_cut() { # <showcase path> <tools-assets path, no extension> <start s> <end s|full> <sound|mute> <pad|crop|->
  # Cuts a light 540px page copy (<out>-web.mp4 + <out>.webp) from a live
  # showcase clip. Start ≥ 0.3 s skips the clips' fade-in so frame 0 is a full
  # picture; frame-check for caption slips and pick the start/end to avoid them.
  # pad: centers 1:1 / 4:5 clips on a blurred copy to fill 9:16. crop: 9:14 → 9:16.
  command -v ffmpeg >/dev/null || { echo "web_cut needs ffmpeg on PATH (sudo apt install ffmpeg)"; exit 1; }
  local src="$TMP/$(basename "$1").mp4" out="$DEST/$2" start="$3" end="$4" audio="$5" vf="scale=540:-2,fps=24"
  local pad="split[a][b];[a]scale=540:960:force_original_aspect_ratio=increase,crop=540:960,boxblur=24:2,eq=brightness=-0.18[bg];[b]scale=540:-2[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2"
  curl -sSfL "https://media.creatvid.com/assets/showcase/$1.mp4?v=1" -o "$src"
  [[ "$6" == pad ]] && vf="$pad,fps=24"
  [[ "$6" == crop ]] && vf="crop=ih*9/16:ih,scale=540:960,fps=24"
  local len=(); [[ "$end" != full ]] && len=(-to "$end")   # -to counts from the cut start
  local a=(-an); [[ "$audio" == sound ]] && a=(-af "loudnorm=I=-16:TP=-1.5:LRA=11" -c:a aac -b:a 96k -ar 48000)
  mkdir -p "$(dirname "$out")"
  ffmpeg -y -loglevel error -ss "$start" -i "$src" "${len[@]}" -vf "$vf" "${a[@]}" \
    -c:v libx264 -crf 27 -preset slow -pix_fmt yuv420p -movflags +faststart "$out-web.mp4"
  small_poster "$out-web.mp4" "$out.webp"
}
og_card() { # <composition> <out.jpg> [extra flags...]  1200x630 OG composition → jpg
  local comp="$1" out="$2"; shift 2
  mkdir -p "$(dirname "$out")"
  npx remotion still "$ENTRY" "$comp" "$TMP/og-card.png" "$@"
  convert "$TMP/og-card.png" -quality 85 "$out"
}

if [[ "$WHAT" == all || "$WHAT" == reddit ]]; then
  # The raw R2 clip is ~65 MB; fetch it once and cut a light 9s, 540px-wide copy.
  curl -sSL "https://media.creatvid.com/gameplay/minecraft/minecraft_1_9-16.mp4" -o "$TMP/raw.mp4"
  npx remotion ffmpeg -y -loglevel error -ss 3 -t 9 -i "$TMP/raw.mp4" -vf scale=540:-2 -an \
    -c:v libx264 -crf 23 -preset veryfast "$TMP/gameplay.mp4"
  P=(--public-dir="$TMP" --props='{"gameplaySrc":"gameplay.mp4"}')
  video RedditStoryCover "$DEST/blog/reddit-story-videos/anatomy.mp4" "${P[@]}"
  poster RedditStoryCover 64 "$DEST/blog/reddit-story-videos/anatomy.webp" "${P[@]}"
  og_from_cover RedditStoryCover 64 "$DEST/og/blog-reddit-story-videos.jpg" "${P[@]}"
fi

if [[ "$WHAT" == all || "$WHAT" == horror ]]; then
  video HorrorIdeasCover "$DEST/blog/horror-story-ideas/cover-v2.mp4"
  poster HorrorIdeasCover 70 "$DEST/blog/horror-story-ideas/cover.webp"
  og_from_cover HorrorIdeasCover 70 "$DEST/og/blog-horror-story-ideas.jpg"
  npx remotion still "$ENTRY" HorrorOg "$TMP/niche-og.png"
  convert "$TMP/niche-og.png" -quality 85 "$DEST/og/niche-horror-story.jpg"
fi

if [[ "$WHAT" == all || "$WHAT" == shorts ]]; then
  video ShortsPayCover "$DEST/blog/shorts-pay/cover-v2.mp4"
  poster ShortsPayCover 200 "$DEST/blog/shorts-pay/cover.webp"
  og_from_cover ShortsPayCover 200 "$DEST/og/blog-how-much-does-youtube-pay-for-shorts.jpg"
  npx remotion still "$ENTRY" ShortsPayOg "$TMP/calc-og.png"
  convert "$TMP/calc-og.png" -quality 85 "$DEST/og/tool-youtube-shorts-money-calculator.jpg"
fi

if [[ "$WHAT" == all || "$WHAT" == hooks ]]; then
  video HooksCover "$DEST/blog/viral-hooks/cover.mp4"
  poster HooksCover 30 "$DEST/blog/viral-hooks/cover.webp"
  og_from_cover HooksCover 30 "$DEST/og/blog-viral-hooks-for-shorts.jpg"
  npx remotion still "$ENTRY" HooksOg "$TMP/hooks-og.png"
  convert "$TMP/hooks-og.png" -quality 85 "$DEST/og/tool-hook-generator.jpg"
fi

if [[ "$WHAT" == all || "$WHAT" == faceless ]]; then
  video FacelessCover "$DEST/blog/faceless-shorts/cover.mp4"
  poster FacelessCover 0 "$DEST/blog/faceless-shorts/cover.webp"
  og_from_cover FacelessCover 0 "$DEST/og/blog-how-to-make-faceless-youtube-shorts.jpg"
fi

if [[ "$WHAT" == all || "$WHAT" == motivation ]]; then
  video MotivationCover "$DEST/blog/motivational-video-ideas/cover.mp4"
  poster MotivationCover 70 "$DEST/blog/motivational-video-ideas/cover.webp"
  og_from_cover MotivationCover 70 "$DEST/og/blog-motivational-video-ideas.jpg"
  npx remotion still "$ENTRY" MotivationOg "$TMP/niche-og.png"
  convert "$TMP/niche-og.png" -quality 85 "$DEST/og/niche-motivation.jpg"
  npx remotion still "$ENTRY" ScriptOg "$TMP/script-og.png"
  convert "$TMP/script-og.png" -quality 85 "$DEST/og/tool-youtube-shorts-script-generator.jpg"
fi

if [[ "$WHAT" == all || "$WHAT" == niches-2 ]]; then
  npx remotion still "$ENTRY" HistoryOg "$TMP/history-og.png"
  convert "$TMP/history-og.png" -quality 85 "$DEST/og/niche-history.jpg"
  npx remotion still "$ENTRY" FactsOg "$TMP/facts-og.png"
  convert "$TMP/facts-og.png" -quality 85 "$DEST/og/niche-fun-facts.jpg"
fi

if [[ "$WHAT" == all || "$WHAT" == channel-ideas ]]; then
  npx remotion still "$ENTRY" ChannelIdeasOg "$TMP/ideas-og.png"
  convert "$TMP/ideas-og.png" -quality 85 "$DEST/og/tool-faceless-channel-ideas.jpg"
fi

if [[ "$WHAT" == all || "$WHAT" == ideas-posts ]]; then
  video ScorecardCover "$DEST/blog/faceless-channel-ideas/cover.mp4"
  poster ScorecardCover 70 "$DEST/blog/faceless-channel-ideas/cover.webp"
  og_from_cover ScorecardCover 70 "$DEST/og/blog-faceless-youtube-channel-ideas.jpg"
  video HistoryIdeasCover "$DEST/blog/history-video-ideas/cover.mp4"
  poster HistoryIdeasCover 40 "$DEST/blog/history-video-ideas/cover.webp"
  og_from_cover HistoryIdeasCover 40 "$DEST/og/blog-history-video-ideas.jpg"
fi

if [[ "$WHAT" == all || "$WHAT" == oct-11 ]]; then
  video AiPolicyCover "$DEST/blog/ai-monetization/cover.mp4"
  poster AiPolicyCover 0 "$DEST/blog/ai-monetization/cover.webp"
  og_from_cover AiPolicyCover 0 "$DEST/og/blog-can-you-monetize-ai-videos-on-youtube.jpg"
  npx remotion still "$ENTRY" TitlesOg "$TMP/titles-og.png"
  convert "$TMP/titles-og.png" -quality 85 "$DEST/og/tool-youtube-shorts-title-generator.jpg"
  npx remotion still "$ENTRY" FakeTextOg "$TMP/fake-text-og.png"
  convert "$TMP/fake-text-og.png" -quality 85 "$DEST/og/tool-fake-text-message-generator.jpg"
fi

if [[ "$WHAT" == all || "$WHAT" == true-crime ]]; then
  video TrueCrimeCover "$DEST/blog/true-crime-channel/cover.mp4"
  poster TrueCrimeCover 0 "$DEST/blog/true-crime-channel/cover.webp"
  og_from_cover TrueCrimeCover 0 "$DEST/og/blog-how-to-start-true-crime-channel.jpg"
  npx remotion still "$ENTRY" TrueCrimeOg "$TMP/true-crime-og.png"
  convert "$TMP/true-crime-og.png" -quality 85 "$DEST/og/niche-true-crime.jpg"
fi

if [[ "$WHAT" == all || "$WHAT" == tiktok ]]; then
  video PlatformPayCover "$DEST/blog/tiktok-vs-shorts-vs-reels/cover.mp4"
  poster PlatformPayCover 0 "$DEST/blog/tiktok-vs-shorts-vs-reels/cover.webp"
  og_from_cover PlatformPayCover 230 "$DEST/og/blog-tiktok-vs-youtube-shorts-vs-reels-pay.jpg"
  npx remotion still "$ENTRY" TikTokCalcOg "$TMP/tiktok-calc-og.png"
  convert "$TMP/tiktok-calc-og.png" -quality 85 "$DEST/og/tool-tiktok-money-calculator.jpg"
fi

if [[ "$WHAT" == all || "$WHAT" == oct-15 ]]; then
  video ChristianIdeasCover "$DEST/blog/christian-channel-ideas/cover.mp4"
  poster ChristianIdeasCover 0 "$DEST/blog/christian-channel-ideas/cover.webp"
  og_from_cover ChristianIdeasCover 0 "$DEST/og/blog-christian-youtube-channel-ideas.jpg"
  npx remotion still "$ENTRY" BibleStoriesOg "$TMP/bible-og.png"
  convert "$TMP/bible-og.png" -quality 85 "$DEST/og/niche-bible-stories.jpg"
  npx remotion still "$ENTRY" WordsTimerOg "$TMP/timer-og.png"
  convert "$TMP/timer-og.png" -quality 85 "$DEST/og/tool-words-to-minutes-calculator.jpg"
fi

if [[ "$WHAT" == all || "$WHAT" == oct-16 ]]; then
  video FactsIdeasCover "$DEST/blog/fun-facts-video-ideas/cover.mp4"
  poster FactsIdeasCover 0 "$DEST/blog/fun-facts-video-ideas/cover.webp"
  og_from_cover FactsIdeasCover 0 "$DEST/og/blog-fun-facts-video-ideas.jpg"
  npx remotion still "$ENTRY" SpaceOg "$TMP/space-og.png"
  convert "$TMP/space-og.png" -quality 85 "$DEST/og/niche-space.jpg"
fi

if [[ "$WHAT" == all || "$WHAT" == oct-17 ]]; then
  video ShortsAlgorithmCover "$DEST/blog/youtube-shorts-algorithm/cover.mp4"
  poster ShortsAlgorithmCover 0 "$DEST/blog/youtube-shorts-algorithm/cover.webp"
  og_from_cover ShortsAlgorithmCover 260 "$DEST/og/blog-youtube-shorts-algorithm.jpg"
  # Parkour footage: the same R2 Minecraft clip as the Reddit cover, cut to 10s so it covers the 9.6s loop.
  curl -sSL "https://media.creatvid.com/gameplay/minecraft/minecraft_1_9-16.mp4" -o "$TMP/raw.mp4"
  npx remotion ffmpeg -y -loglevel error -ss 3 -t 10 -i "$TMP/raw.mp4" -vf scale=540:-2 -an \
    -c:v libx264 -crf 23 -preset veryfast "$TMP/parkour.mp4"
  P=(--public-dir="$TMP" --props='{"gameplaySrc":"parkour.mp4"}')
  video ParkourCover "$DEST/blog/minecraft-parkour-videos/cover.mp4" "${P[@]}"
  poster ParkourCover 0 "$DEST/blog/minecraft-parkour-videos/cover.webp" "${P[@]}"
  og_from_cover ParkourCover 140 "$DEST/og/blog-how-to-make-minecraft-parkour-videos.jpg" "${P[@]}"
  video TextStoryCover "$DEST/blog/fake-text-story-videos/cover.mp4"
  poster TextStoryCover 0 "$DEST/blog/fake-text-story-videos/cover.webp"
  og_from_cover TextStoryCover 230 "$DEST/og/blog-how-to-make-fake-text-story-videos.jpg"
fi

if [[ "$WHAT" == all || "$WHAT" == oct-18 ]]; then
  video KidsStoryCover "$DEST/blog/kids-story-channel/cover.mp4"
  poster KidsStoryCover 0 "$DEST/blog/kids-story-channel/cover.webp"
  og_from_cover KidsStoryCover 200 "$DEST/og/blog-how-to-start-kids-story-channel.jpg"
  npx remotion still "$ENTRY" BedtimeStoryOg "$TMP/bedtime-og.png"
  convert "$TMP/bedtime-og.png" -quality 85 "$DEST/og/tool-bedtime-story-generator.jpg"
  npx remotion still "$ENTRY" KidsStoriesOg "$TMP/kids-og.png"
  convert "$TMP/kids-og.png" -quality 85 "$DEST/og/niche-kids-stories.jpg"
  npx remotion still "$ENTRY" MysteryOg "$TMP/mystery-og.png"
  convert "$TMP/mystery-og.png" -quality 85 "$DEST/og/niche-mystery.jpg"
fi

if [[ "$WHAT" == all || "$WHAT" == oct-21 ]]; then
  video ShortsIdeasCover "$DEST/blog/youtube-shorts-ideas/cover.mp4"
  poster ShortsIdeasCover 0 "$DEST/blog/youtube-shorts-ideas/cover.webp"
  og_from_cover ShortsIdeasCover 0 "$DEST/og/blog-youtube-shorts-ideas.jpg"
  npx remotion still "$ENTRY" VideoIdeasOg "$TMP/ideas-og.png"
  convert "$TMP/ideas-og.png" -quality 85 "$DEST/og/tool-video-ideas-generator.jpg"
  npx remotion still "$ENTRY" HashtagOg "$TMP/hashtag-og.png"
  convert "$TMP/hashtag-og.png" -quality 85 "$DEST/og/tool-hashtag-generator.jpg"
fi

if [[ "$WHAT" == all || "$WHAT" == oct-22 ]]; then
  video PostingTimeCover "$DEST/blog/best-time-to-post/cover.mp4"
  poster PostingTimeCover 0 "$DEST/blog/best-time-to-post/cover.webp"
  og_from_cover PostingTimeCover 0 "$DEST/og/blog-best-time-to-post.jpg"
  npx remotion still "$ENTRY" CaptionOg "$TMP/caption-og.png"
  convert "$TMP/caption-og.png" -quality 85 "$DEST/og/tool-caption-generator.jpg"
fi

if [[ "$WHAT" == all || "$WHAT" == oct-23 ]]; then
  video EngagementCover "$DEST/blog/good-engagement-rate/cover.mp4"
  poster EngagementCover 0 "$DEST/blog/good-engagement-rate/cover.webp"
  og_from_cover EngagementCover 0 "$DEST/og/blog-good-engagement-rate.jpg"
  npx remotion still "$ENTRY" EngagementOg "$TMP/engagement-og.png"
  convert "$TMP/engagement-og.png" -quality 85 "$DEST/og/tool-engagement-rate-calculator.jpg"
fi

if [[ "$WHAT" == all || "$WHAT" == oct-25 ]]; then
  video YouTubeSeoCover "$DEST/blog/youtube-seo/cover.mp4"
  poster YouTubeSeoCover 0 "$DEST/blog/youtube-seo/cover.webp"
  og_from_cover YouTubeSeoCover 0 "$DEST/og/blog-youtube-seo.jpg"
  npx remotion still "$ENTRY" DescriptionOg "$TMP/description-og.png"
  convert "$TMP/description-og.png" -quality 85 "$DEST/og/tool-youtube-description-generator.jpg"
fi

if [[ "$WHAT" == all || "$WHAT" == oct-27 ]]; then
  video InstagramBioCover "$DEST/blog/instagram-bio-ideas/cover.mp4"
  poster InstagramBioCover 0 "$DEST/blog/instagram-bio-ideas/cover.webp"
  og_from_cover InstagramBioCover 0 "$DEST/og/blog-instagram-bio-ideas.jpg"
  video TikTokAlgorithmCover "$DEST/blog/tiktok-algorithm/cover.mp4"
  poster TikTokAlgorithmCover 0 "$DEST/blog/tiktok-algorithm/cover.webp"
  og_from_cover TikTokAlgorithmCover 0 "$DEST/og/blog-tiktok-algorithm.jpg"
  npx remotion still "$ENTRY" BioOg "$TMP/bio-og.png"
  convert "$TMP/bio-og.png" -quality 85 "$DEST/og/tool-bio-generator.jpg"
fi

if [[ "$WHAT" == all || "$WHAT" == vertical-video ]]; then
  video VideoSizeCover "$DEST/blog/vertical-video-size/cover.mp4"
  poster VideoSizeCover 0 "$DEST/blog/vertical-video-size/cover.webp"
  og_from_cover VideoSizeCover 0 "$DEST/og/blog-vertical-video-size.jpg"
  npx remotion still "$ENTRY" SafeZoneOg "$TMP/safe-zone-og.png"
  convert "$TMP/safe-zone-og.png" -quality 85 "$DEST/og/tool-safe-zone-checker.jpg"
fi

if [[ "$WHAT" == all || "$WHAT" == thumbnails ]]; then
  video ThumbnailSizeCover "$DEST/blog/youtube-thumbnail-size/cover.mp4"
  poster ThumbnailSizeCover 0 "$DEST/blog/youtube-thumbnail-size/cover.webp"
  og_from_cover ThumbnailSizeCover 0 "$DEST/og/blog-youtube-thumbnail-size.jpg"
  npx remotion still "$ENTRY" ThumbnailToolOg "$TMP/thumbnail-og.png"
  convert "$TMP/thumbnail-og.png" -quality 85 "$DEST/og/tool-youtube-thumbnail-preview.jpg"
fi

if [[ "$WHAT" == all || "$WHAT" == oct-29 ]]; then
  video StatsCover "$DEST/blog/short-form-video-statistics/cover.mp4"
  poster StatsCover 0 "$DEST/blog/short-form-video-statistics/cover.webp"
  og_from_cover StatsCover 30 "$DEST/og/blog-short-form-video-statistics.jpg"
  npx remotion still "$ENTRY" VsRevidOg "$TMP/vs-og.png"
  convert "$TMP/vs-og.png" -quality 85 "$DEST/og/compare-creatvid-vs-revid.jpg"
  npx remotion still "$ENTRY" RevidAlternativesOg "$TMP/alt-og.png"
  convert "$TMP/alt-og.png" -quality 85 "$DEST/og/alternatives-revid.jpg"
  npx remotion still "$ENTRY" ShortsPlatformOg "$TMP/shorts-og.png"
  convert "$TMP/shorts-og.png" -quality 85 "$DEST/og/for-youtube-shorts.jpg"
fi

if [[ "$WHAT" == all || "$WHAT" == oct-30 ]]; then
  video WouldYouRatherCover "$DEST/blog/would-you-rather-questions/cover.mp4"
  poster WouldYouRatherCover 0 "$DEST/blog/would-you-rather-questions/cover.webp"
  og_from_cover WouldYouRatherCover 0 "$DEST/og/blog-would-you-rather-questions.jpg"
  npx remotion still "$ENTRY" WyrToolOg "$TMP/wyr-tool-og.png"
  convert "$TMP/wyr-tool-og.png" -quality 85 "$DEST/og/tool-would-you-rather-generator.jpg"
  npx remotion still "$ENTRY" WyrNicheOg "$TMP/wyr-niche-og.png"
  convert "$TMP/wyr-niche-og.png" -quality 85 "$DEST/og/niche-would-you-rather.jpg"
fi

if [[ "$WHAT" == all || "$WHAT" == nov-08 ]]; then
  video TalkingObjectsCover "$DEST/blog/talking-object-videos/cover.mp4"
  poster TalkingObjectsCover 0 "$DEST/blog/talking-object-videos/cover.webp"
  og_from_cover TalkingObjectsCover 0 "$DEST/og/blog-how-to-make-talking-object-videos.jpg"
fi

if [[ "$WHAT" == all || "$WHAT" == nov-10 ]]; then
  video RedditIdeasCover "$DEST/blog/reddit-story-ideas/cover.mp4"
  poster RedditIdeasCover 0 "$DEST/blog/reddit-story-ideas/cover.webp"
  og_from_cover RedditIdeasCover 0 "$DEST/og/blog-reddit-story-ideas.jpg"
  npx remotion still "$ENTRY" VsCrayoOg "$TMP/vs-crayo-og.png"
  convert "$TMP/vs-crayo-og.png" -quality 85 "$DEST/og/compare-creatvid-vs-crayo.jpg"
  npx remotion still "$ENTRY" CrayoAlternativesOg "$TMP/alt-crayo-og.png"
  convert "$TMP/alt-crayo-og.png" -quality 85 "$DEST/og/alternatives-crayo.jpg"
  # Revid refresh (Nov 10 re-check): new names, the Oct 29 files stay as they are.
  npx remotion still "$ENTRY" VsRevidOg "$TMP/vs-og.png"
  convert "$TMP/vs-og.png" -quality 85 "$DEST/og/compare-creatvid-vs-revid-v2.jpg"
  npx remotion still "$ENTRY" RevidAlternativesOg "$TMP/alt-og.png"
  convert "$TMP/alt-og.png" -quality 85 "$DEST/og/alternatives-revid-v2.jpg"
fi

if [[ "$WHAT" == all || "$WHAT" == nov-11 ]]; then
  npx remotion still "$ENTRY" YouTubeMoneyOg "$TMP/yt-money-og.png"
  convert "$TMP/yt-money-og.png" -quality 85 "$DEST/og/tool-youtube-money-calculator.jpg"
  npx remotion still "$ENTRY" StoryToolOg "$TMP/story-og.png"
  convert "$TMP/story-og.png" -quality 85 "$DEST/og/tool-ai-story-generator.jpg"
fi

if [[ "$WHAT" == all || "$WHAT" == nov-12 ]]; then
  # Cover loop: real showcase clips from R2 (needs internet). Poster and OG are frame 0.
  video AiVideosCover "$DEST/blog/how-to-make-ai-videos/cover.mp4"
  poster AiVideosCover 0 "$DEST/blog/how-to-make-ai-videos/cover.webp"
  og_from_cover AiVideosCover 0 "$DEST/og/blog-how-to-make-ai-videos.jpg"
  npx remotion still "$ENTRY" AiStoryOg "$TMP/ai-story-og.png"
  convert "$TMP/ai-story-og.png" -quality 85 "$DEST/og/niche-ai-story.jpg"
  npx remotion still "$ENTRY" VideoPromptOg "$TMP/video-prompt-og.png"
  convert "$TMP/video-prompt-og.png" -quality 85 "$DEST/og/tool-ai-video-prompt-generator.jpg"
fi

if [[ "$WHAT" == all || "$WHAT" == nov-14 ]]; then
  # /for/tiktok and /videos/ai-cartoon reuse live showcase clips (2-3.6 MB, with
  # sound). Cut light page copies: 540px wide, muted, faststart, starting past
  # the clips' 0.2s fade-in so frame 0 (the poster) is a full picture.
  web_copy() { # <showcase path without extension> <tools-assets path without extension>
    local src="$1" out="$DEST/$2"
    mkdir -p "$(dirname "$out")"
    curl -sSfL "https://media.creatvid.com/assets/showcase/$src.mp4?v=1" -o "$TMP/raw.mp4"
    npx remotion ffmpeg -y -loglevel error -ss 0.4 -i "$TMP/raw.mp4" -vf scale=540:-2 -an \
      -c:v libx264 -crf 26 -preset slow -pix_fmt yuv420p -movflags +faststart "$out-web.mp4"
    npx remotion ffmpeg -y -loglevel error -i "$out-web.mp4" -frames:v 1 "$TMP/poster.png"
    convert "$TMP/poster.png" -quality 72 "$out.webp"
  }
  web_copy landing/use-cases/uc-stores for/tiktok/ugc-product-ad
  web_copy landing/modes/modes-gameplay for/tiktok/gameplay-reddit-story
  web_copy landing/use-cases/uc-coaches for/tiktok/3d-piggy-bank
  web_copy landing/hero/hero-3d niche/ai-cartoon/3d-talking-cat
  web_copy dashboard/home/home-faceless niche/ai-cartoon/3d-glass-planet
  npx remotion still "$ENTRY" TikTokPlatformOg "$TMP/tiktok-og.png"
  convert "$TMP/tiktok-og.png" -quality 85 "$DEST/og/for-tiktok.jpg"
  npx remotion still "$ENTRY" AiCartoonOg "$TMP/cartoon-og.png"
  convert "$TMP/cartoon-og.png" -quality 85 "$DEST/og/niche-ai-cartoon.jpg"
fi

if [[ "$WHAT" == all || "$WHAT" == nov-14b ]]; then
  # /videos/ai-product-video and /videos/ai-animal reuse live showcase clips.
  # Same light page copies as nov-14; the 1:1 clips are centered on a blurred,
  # darkened copy of themselves to fill a 9:16 frame, so the sample tiles
  # (9:16, object-cover) show the whole square instead of cropping it.
  web_copy_b() { # <showcase path without extension> <tools-assets path without extension> [square]
    local src="$1" out="$DEST/$2" vf="scale=540:-2"
    [[ "${3:-}" == square ]] && vf="split[a][b];[a]scale=540:960:force_original_aspect_ratio=increase,crop=540:960,boxblur=24:2,eq=brightness=-0.18[bg];[b]scale=540:-2[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2"
    mkdir -p "$(dirname "$out")"
    curl -sSfL "https://media.creatvid.com/assets/showcase/$src.mp4?v=1" -o "$TMP/raw.mp4"
    # System ffmpeg: Remotion's bundled build has no blur/overlay filters.
    ffmpeg -y -loglevel error -ss 0.4 -i "$TMP/raw.mp4" -vf "$vf" -an \
      -c:v libx264 -crf 26 -preset slow -pix_fmt yuv420p -movflags +faststart "$out-web.mp4"
    ffmpeg -y -loglevel error -i "$out-web.mp4" -frames:v 1 "$TMP/poster.png"
    convert "$TMP/poster.png" -quality 72 "$out.webp"
  }
  command -v ffmpeg >/dev/null || { echo "nov-14b needs ffmpeg on PATH (sudo apt install ffmpeg)"; exit 1; }
  web_copy_b landing/hero/hero-product-ad niche/ai-product-video/perfume-commercial
  web_copy_b landing/modes/modes-3d niche/ai-product-video/3d-avocado-mascot square
  web_copy_b landing/hero/hero-ai-clip niche/ai-animal/koi-dragon
  web_copy_b landing/modes/modes-ai-clip niche/ai-animal/fox-snow square
  npx remotion still "$ENTRY" ProductVideoOg "$TMP/product-og.png"
  convert "$TMP/product-og.png" -quality 85 "$DEST/og/niche-ai-product-video.jpg"
  npx remotion still "$ENTRY" AiAnimalOg "$TMP/animal-og.png"
  convert "$TMP/animal-og.png" -quality 85 "$DEST/og/niche-ai-animal.jpg"
fi

if [[ "$WHAT" == all || "$WHAT" == nov-15 ]]; then
  # /videos/ai-travel and /videos/ai-funny reuse live showcase clips. Same
  # light page copies as nov-14b, with a per-clip start: the Swiss train starts
  # at 1.5s, past a caption slip in its first line ("this canned train ride"),
  # and the noir parrot at 0.9s, once its first caption is fully in. Clips that
  # aren't 9:16 (the 16:9 cowboy duel, the 4:5 skeleton) are centered on a
  # blurred, darkened copy of themselves, so the 9:16 tiles show the whole shot.
  web_copy_c() { # <showcase path without extension> <tools-assets path without extension> <start seconds> [pad]
    local src="$1" out="$DEST/$2" ss="$3" vf="scale=540:-2"
    [[ "${4:-}" == pad ]] && vf="split[a][b];[a]scale=540:960:force_original_aspect_ratio=increase,crop=540:960,boxblur=24:2,eq=brightness=-0.18[bg];[b]scale=540:-2[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2"
    mkdir -p "$(dirname "$out")"
    curl -sSfL "https://media.creatvid.com/assets/showcase/$src.mp4?v=1" -o "$TMP/raw.mp4"
    # System ffmpeg: Remotion's bundled build has no blur/overlay filters.
    ffmpeg -y -loglevel error -ss "$ss" -i "$TMP/raw.mp4" -vf "$vf" -an \
      -c:v libx264 -crf 26 -preset slow -pix_fmt yuv420p -movflags +faststart "$out-web.mp4"
    ffmpeg -y -loglevel error -i "$out-web.mp4" -frames:v 1 "$TMP/poster.png"
    # Posters stay under 60 KB (playbook §6): step the quality down, then the
    # size (the tiles show at most 260px wide), until it fits.
    local q size
    for size in 540 432; do
      for q in 72 62 52; do
        convert "$TMP/poster.png" -resize "${size}x" -quality "$q" "$out.webp"
        if (( $(stat -c%s "$out.webp") <= 61440 )); then return 0; fi
      done
    done
    echo "warning: $out.webp is still over 60 KB"
  }
  command -v ffmpeg >/dev/null || { echo "nov-15 needs ffmpeg on PATH (sudo apt install ffmpeg)"; exit 1; }
  web_copy_c landing/hero/hero-stock niche/ai-travel/swiss-alps-train 1.5
  web_copy_c landing/modes/modes-moving-portrait niche/ai-travel/great-pyramid 0.4
  web_copy_c landing/hero/hero-ai-film niche/ai-funny/noir-parrot 0.9
  web_copy_c landing/modes/modes-ai-film niche/ai-funny/cowboy-selfie-duel 0.4 pad
  web_copy_c landing/results/res-film niche/ai-funny/skeleton-guest-list 0.4 pad
  # The OG cards read the posters just cut above (--public-dir), not the R2 originals.
  npx remotion still "$ENTRY" AiTravelOg "$TMP/travel-og.png" --public-dir="$DEST"
  convert "$TMP/travel-og.png" -quality 85 "$DEST/og/niche-ai-travel.jpg"
  npx remotion still "$ENTRY" AiFunnyOg "$TMP/funny-og.png" --public-dir="$DEST"
  convert "$TMP/funny-og.png" -quality 85 "$DEST/og/niche-ai-funny.jpg"
fi

if [[ "$WHAT" == all || "$WHAT" == nov-16 ]]; then
  # /videos/ai-video-ads and /videos/ai-promo-video. No paid API calls: ffmpeg
  # cuts from the owner's UGC product ad (a local CreatVid render, 1080x1920,
  # 31 s, with voice) and from showcase clips already on R2.
  #  - The full ad keeps its audio (the page tile has a "Sound on" button):
  #    540px, AAC 96 kbps, loudness-normalized so it isn't louder than the site.
  #  - Shot cuts were found with ffmpeg's scene filter: creator 0-4.5 s, macro
  #    sole shot 4.5-7.5 s, creator, gym-floor shot 10.625-13.625 s, creator.
  #  - The 9:14 street-food clip (AI Clip) is centered on a blurred, darkened
  #    copy of itself to fill the 9:16 tile, like nov-14b/nov-15.
  # Source: UGC_SRC=/path/to/ad.mp4, default the first .mp4 in tmp/ugc-test/.
  UGC_SRC="${UGC_SRC:-$(ls "$REPO"/tmp/ugc-test/*.mp4 2>/dev/null | head -n 1)}"
  [[ -f "$UGC_SRC" ]] || { echo "nov-16 needs the UGC ad: put it in tmp/ugc-test/ or set UGC_SRC"; exit 1; }
  command -v ffmpeg >/dev/null || { echo "nov-16 needs ffmpeg on PATH (sudo apt install ffmpeg)"; exit 1; }
  PAD="split[a][b];[a]scale=540:960:force_original_aspect_ratio=increase,crop=540:960,boxblur=24:2,eq=brightness=-0.18[bg];[b]scale=540:-2[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2"
  poster16() { # <web mp4> <out.webp> [seconds]  (≤ 60 KB, playbook §6)
    ffmpeg -y -loglevel error -ss "${3:-0}" -i "$1" -frames:v 1 "$TMP/poster.png"
    local q size
    for size in 540 432; do
      for q in 72 62 52; do
        convert "$TMP/poster.png" -resize "${size}x" -quality "$q" "$2"
        if (( $(stat -c%s "$2") <= 61440 )); then return 0; fi
      done
    done
    echo "warning: $2 is still over 60 KB"
  }
  cut16() { # <source mp4> <tools-assets path without extension> <start s> <duration s|full> <sound|mute> [pad|-] [poster s]
    local src="$1" out="$DEST/$2" ss="$3" dur="$4" audio="$5" vf="scale=540:-2,fps=24" at="${7:-0}"
    [[ "${6:-}" == pad ]] && vf="$PAD,fps=24"
    local len=(); [[ "$dur" != full ]] && len=(-t "$dur")
    local a=(-an); [[ "$audio" == sound ]] && a=(-af "loudnorm=I=-16:TP=-1.5:LRA=11" -c:a aac -b:a 96k -ar 48000)
    mkdir -p "$(dirname "$out")"
    ffmpeg -y -loglevel error -ss "$ss" -i "$src" "${len[@]}" -vf "$vf" "${a[@]}" \
      -c:v libx264 -crf 27 -preset slow -pix_fmt yuv420p -movflags +faststart "$out-web.mp4"
    poster16 "$out-web.mp4" "$out.webp" "$at"
  }
  fetch16() { curl -sSfL "https://media.creatvid.com/assets/showcase/$1.mp4?v=1" -o "$TMP/$(basename "$1").mp4"; echo "$TMP/$(basename "$1").mp4"; }

  cut16 "$UGC_SRC" niche/ai-video-ads/sneaker-ugc-ad 0 full sound
  cut16 "$UGC_SRC" niche/ai-video-ads/sneaker-3d-shot 4.55 2.9 mute
  # Its first frames fade up from black, so the poster comes from 1.5 s in.
  cut16 "$(fetch16 landing/use-cases/uc-agencies)" niche/ai-promo-video/bakery-brand-story 0 full sound - 1.5
  # Fades up from black too: poster from 1 s in.
  cut16 "$(fetch16 dashboard/home/home-ai-clip)" niche/ai-promo-video/street-food-teaser 0 full mute pad 1
  cut16 "$UGC_SRC" niche/ai-promo-video/sneaker-launch-shot 10.67 2.9 mute
  # The OG cards read the posters just cut above (--public-dir), not R2.
  npx remotion still "$ENTRY" AiVideoAdsOg "$TMP/ads-og.png" --public-dir="$DEST"
  convert "$TMP/ads-og.png" -quality 85 "$DEST/og/niche-ai-video-ads.jpg"
  npx remotion still "$ENTRY" AiPromoVideoOg "$TMP/promo-og.png" --public-dir="$DEST"
  convert "$TMP/promo-og.png" -quality 85 "$DEST/og/niche-ai-promo-video.jpg"
fi

if [[ "$WHAT" == all || "$WHAT" == nov-17 ]]; then
  # /videos/ai-educational-video and /videos/ai-documentary. No paid API calls:
  # ffmpeg cuts from showcase clips already on R2 (frame-checked 2026-11-17).
  #  - Every clip fades up from black over its first ~0.2 s, so cuts start at 0.3 s.
  #  - Pompeii (hero-ai-scenes) stops at 3.1 s: its next caption ("By sunset,
  #    Pompeii was buried under six meters of ash") overstates how fast the
  #    town was buried, so the copy keeps only "At noon, the mountain exploded."
  #  - Alexandria (hero-moving) keeps its narration; the tile has Sound on.
  #  - The 1:1 volcano and the 4:5 Trojan Horse are centered on a blurred,
  #    darkened copy of themselves to fill the 9:16 tile (like nov-14b/15/16);
  #    the 9:14 cactus is center-cropped to 9:16 instead (only its sides go).
  command -v ffmpeg >/dev/null || { echo "nov-17 needs ffmpeg on PATH (sudo apt install ffmpeg)"; exit 1; }
  PAD17="split[a][b];[a]scale=540:960:force_original_aspect_ratio=increase,crop=540:960,boxblur=24:2,eq=brightness=-0.18[bg];[b]scale=540:-2[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2"
  poster17() { # <web mp4> <out.webp>  (≤ 60 KB, playbook §6)
    ffmpeg -y -loglevel error -i "$1" -frames:v 1 "$TMP/poster.png"
    local q size
    for size in 540 432; do
      for q in 72 62 52; do
        convert "$TMP/poster.png" -resize "${size}x" -quality "$q" "$2"
        if (( $(stat -c%s "$2") <= 61440 )); then return 0; fi
      done
    done
    echo "warning: $2 is still over 60 KB"
  }
  cut17() { # <showcase path> <tools-assets path without extension> <end s|full> <sound|mute> <pad|crop|->
    local src="$TMP/$(basename "$1").mp4" out="$DEST/$2" end="$3" audio="$4" vf="scale=540:-2,fps=24"
    curl -sSfL "https://media.creatvid.com/assets/showcase/$1.mp4?v=1" -o "$src"
    [[ "$5" == pad ]] && vf="$PAD17,fps=24"
    [[ "$5" == crop ]] && vf="crop=ih*9/16:ih,scale=540:960,fps=24"
    local len=(); [[ "$end" != full ]] && len=(-to "$end")
    local a=(-an); [[ "$audio" == sound ]] && a=(-af "loudnorm=I=-16:TP=-1.5:LRA=11" -c:a aac -b:a 96k -ar 48000)
    mkdir -p "$(dirname "$out")"
    ffmpeg -y -loglevel error -ss 0.3 -i "$src" "${len[@]}" -vf "$vf" "${a[@]}" \
      -c:v libx264 -crf 27 -preset slow -pix_fmt yuv420p -movflags +faststart "$out-web.mp4"
    poster17 "$out-web.mp4" "$out.webp"
  }
  # -to is measured from the cut start (input seeking resets timestamps), so 2.8 = source 3.1 s.
  cut17 landing/results/res-kids niche/ai-educational-video/volcano-lesson full mute pad
  cut17 landing/hero/hero-ai-scenes niche/ai-educational-video/pompeii-opener 2.8 mute -
  cut17 dashboard/home/home-3d niche/ai-educational-video/desert-climate full mute crop
  cut17 landing/hero/hero-moving niche/ai-documentary/library-alexandria full sound -
  cut17 landing/modes/modes-ai-scenes niche/ai-documentary/atlantis-legend full mute -
  cut17 landing/results/res-history niche/ai-documentary/trojan-horse full mute pad
  # The OG cards read the posters just cut above (--public-dir), not R2.
  npx remotion still "$ENTRY" AiEducationalVideoOg "$TMP/edu-og.png" --public-dir="$DEST"
  convert "$TMP/edu-og.png" -quality 85 "$DEST/og/niche-ai-educational-video.jpg"
  npx remotion still "$ENTRY" AiDocumentaryOg "$TMP/doc-og.png" --public-dir="$DEST"
  convert "$TMP/doc-og.png" -quality 85 "$DEST/og/niche-ai-documentary.jpg"
fi

if [[ "$WHAT" == all || "$WHAT" == nov-17c ]]; then
  # /for/instagram-reels and /videos/ai-finance. No paid API calls: ffmpeg cuts
  # from showcase clips already on R2 (frame-checked 2026-11-17), same helpers
  # as nov-17 (cuts start at 0.3 s, past the fade-up from black).
  #  - uc-creators (motivation, Faceless) and uc-coaches (the 3D piggy bank,
  #    "Pay yourself first…") keep their voice; the tiles have Sound on.
  #  - The 9:14 knight (home-ai-film) is center-cropped to 9:16; the 1:1
  #    dragon egg (res-clip) is centered on a blurred copy of itself.
  command -v ffmpeg >/dev/null || { echo "nov-17c needs ffmpeg on PATH (sudo apt install ffmpeg)"; exit 1; }
  PAD17c="split[a][b];[a]scale=540:960:force_original_aspect_ratio=increase,crop=540:960,boxblur=24:2,eq=brightness=-0.18[bg];[b]scale=540:-2[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2"
  poster17c() { # <web mp4> <out.webp>  (≤ 60 KB, playbook §6)
    ffmpeg -y -loglevel error -i "$1" -frames:v 1 "$TMP/poster.png"
    local q size
    for size in 540 432; do
      for q in 72 62 52; do
        convert "$TMP/poster.png" -resize "${size}x" -quality "$q" "$2"
        if (( $(stat -c%s "$2") <= 61440 )); then return 0; fi
      done
    done
    echo "warning: $2 is still over 60 KB"
  }
  cut17c() { # <showcase path> <tools-assets path without extension> <sound|mute> <pad|crop|->
    local src="$TMP/$(basename "$1").mp4" out="$DEST/$2" audio="$3" vf="scale=540:-2,fps=24"
    curl -sSfL "https://media.creatvid.com/assets/showcase/$1.mp4?v=1" -o "$src"
    [[ "$4" == pad ]] && vf="$PAD17c,fps=24"
    [[ "$4" == crop ]] && vf="crop=ih*9/16:ih,scale=540:960,fps=24"
    local a=(-an); [[ "$audio" == sound ]] && a=(-af "loudnorm=I=-16:TP=-1.5:LRA=11" -c:a aac -b:a 96k -ar 48000)
    mkdir -p "$(dirname "$out")"
    ffmpeg -y -loglevel error -ss 0.3 -i "$src" -vf "$vf" "${a[@]}" \
      -c:v libx264 -crf 27 -preset slow -pix_fmt yuv420p -movflags +faststart "$out-web.mp4"
    poster17c "$out-web.mp4" "$out.webp"
  }
  cut17c landing/use-cases/uc-creators for/instagram-reels/motivation-reel sound -
  cut17c dashboard/home/home-ai-film for/instagram-reels/knight-dragon mute crop
  cut17c landing/results/res-clip for/instagram-reels/dragon-egg mute pad
  cut17c landing/use-cases/uc-coaches niche/ai-finance/piggy-bank-pay-yourself-first sound -
  # The OG cards read the posters just cut above (--public-dir), not R2.
  npx remotion still "$ENTRY" ReelsPlatformOg "$TMP/reels-og.png" --public-dir="$DEST"
  convert "$TMP/reels-og.png" -quality 85 "$DEST/og/for-instagram-reels.jpg"
  npx remotion still "$ENTRY" AiFinanceOg "$TMP/finance-og.png" --public-dir="$DEST"
  convert "$TMP/finance-og.png" -quality 85 "$DEST/og/niche-ai-finance.jpg"
fi

if [[ "$WHAT" == all || "$WHAT" == nov-17b ]]; then
  # /blog/horizontal-to-vertical-video, /blog/youtube-monetization-requirements
  # and /tools/aspect-ratio-calculator. Drawn entirely by Remotion (no clips,
  # no API calls). Covers loop with frame 0 complete; poster and OG are frame 0.
  video ReframeCover "$DEST/blog/horizontal-to-vertical-video/cover.mp4"
  poster ReframeCover 0 "$DEST/blog/horizontal-to-vertical-video/cover.webp"
  og_from_cover ReframeCover 0 "$DEST/og/blog-horizontal-to-vertical-video.jpg"
  video YppCover "$DEST/blog/youtube-monetization-requirements/cover.mp4"
  poster YppCover 0 "$DEST/blog/youtube-monetization-requirements/cover.webp"
  og_from_cover YppCover 0 "$DEST/og/blog-youtube-monetization-requirements.jpg"
  npx remotion still "$ENTRY" AspectRatioOg "$TMP/aspect-og.png"
  convert "$TMP/aspect-og.png" -quality 85 "$DEST/og/tool-aspect-ratio-calculator.jpg"
fi

if [[ "$WHAT" == all || "$WHAT" == nov-21 ]]; then
  # /blog/best-reddit-story-video-generators, /blog/best-faceless-video-generators,
  # /blog/ai-fruit-drama and /alternatives/arcads. Cover loops and OG cards are
  # drawn by Remotion (lists from lib/content/best-lists.ts; frame 0 complete).
  # CreatVid's pick card shows a muted 540px web copy of the landing gameplay
  # sample (a real render: a tech story over Minecraft parkour, frame-checked
  # 2026-11-21; it starts on "For years,"). No paid API calls.
  command -v ffmpeg >/dev/null || { echo "nov-21 needs ffmpeg on PATH (sudo apt install ffmpeg)"; exit 1; }
  video BestRedditCover "$DEST/blog/best-reddit-story-video-generators/cover.mp4"
  poster BestRedditCover 0 "$DEST/blog/best-reddit-story-video-generators/cover.webp"
  og_from_cover BestRedditCover 0 "$DEST/og/blog-best-reddit-story-video-generators.jpg"
  video BestFacelessCover "$DEST/blog/best-faceless-video-generators/cover.mp4"
  poster BestFacelessCover 0 "$DEST/blog/best-faceless-video-generators/cover.webp"
  og_from_cover BestFacelessCover 0 "$DEST/og/blog-best-faceless-video-generators.jpg"
  # cover-v2: v1 went live with an older cold-open line (2026-11-21); files are immutable.
  video FruitDramaCover "$DEST/blog/ai-fruit-drama/cover-v2.mp4"
  poster FruitDramaCover 0 "$DEST/blog/ai-fruit-drama/cover-v2.webp"
  og_from_cover FruitDramaCover 150 "$DEST/og/blog-ai-fruit-drama.jpg"
  npx remotion still "$ENTRY" ArcadsAlternativesOg "$TMP/alt-arcads-og.png"
  convert "$TMP/alt-arcads-og.png" -quality 85 "$DEST/og/alternatives-arcads.jpg"
  B21="$DEST/blog/best-reddit-story-video-generators"
  curl -sSfL "https://media.creatvid.com/assets/landing-sample/gameplay-sample.mp4" -o "$TMP/gameplay-sample.mp4"
  ffmpeg -y -loglevel error -i "$TMP/gameplay-sample.mp4" -vf "scale=540:-2,fps=24" -an \
    -c:v libx264 -crf 27 -preset slow -pix_fmt yuv420p -movflags +faststart "$B21/creatvid-gameplay.mp4"
  ffmpeg -y -loglevel error -ss 0.6 -i "$B21/creatvid-gameplay.mp4" -frames:v 1 "$TMP/g21.png"  # first caption on screen
  for q in 72 62 52; do
    convert "$TMP/g21.png" -resize 540x -quality "$q" "$B21/creatvid-gameplay.webp"
    if (( $(stat -c%s "$B21/creatvid-gameplay.webp") <= 61440 )); then break; fi
  done
fi

if [[ "$WHAT" == all || "$WHAT" == nov-21b ]]; then
  # Day 2 of the 2026-11-21 sprint: /blog/best-ai-ugc-video-generators,
  # /blog/how-to-make-an-ai-short-film and /blog/best-ai-video-models. Drawn by Remotion only (frame 0 complete).
  video BestUgcCover "$DEST/blog/best-ai-ugc-video-generators/cover.mp4"
  poster BestUgcCover 0 "$DEST/blog/best-ai-ugc-video-generators/cover.webp"
  og_from_cover BestUgcCover 0 "$DEST/og/blog-best-ai-ugc-video-generators.jpg"
  video ShortFilmCover "$DEST/blog/how-to-make-an-ai-short-film/cover.mp4"
  poster ShortFilmCover 0 "$DEST/blog/how-to-make-an-ai-short-film/cover.webp"
  og_from_cover ShortFilmCover 0 "$DEST/og/blog-how-to-make-an-ai-short-film.jpg"
  video BestModelsCover "$DEST/blog/best-ai-video-models/cover.mp4"
  poster BestModelsCover 0 "$DEST/blog/best-ai-video-models/cover.webp"
  og_from_cover BestModelsCover 0 "$DEST/og/blog-best-ai-video-models.jpg"
fi

if [[ "$WHAT" == all || "$WHAT" == nov-23 ]]; then
  # /videos/brainrot, /tools/short-film-script-generator and
  # /blog/how-much-do-faceless-youtube-channels-make. No clips are cut or
  # generated: /videos/brainrot reuses four samples already live on R2, and
  # BrainrotOg reads their live posters (needs internet). The script card and
  # the earnings cover are drawn by Remotion (cover frame 0 complete).
  npx remotion still "$ENTRY" BrainrotOg "$TMP/brainrot-og.png"
  mkdir -p "$DEST/og"
  convert "$TMP/brainrot-og.png" -quality 85 "$DEST/og/niche-brainrot.jpg"
  npx remotion still "$ENTRY" FilmScriptOg "$TMP/film-script-og.png"
  convert "$TMP/film-script-og.png" -quality 85 "$DEST/og/tool-short-film-script-generator.jpg"
  video FacelessEarningsCover "$DEST/blog/how-much-do-faceless-youtube-channels-make/cover.mp4"
  poster FacelessEarningsCover 0 "$DEST/blog/how-much-do-faceless-youtube-channels-make/cover.webp"
  og_from_cover FacelessEarningsCover 0 "$DEST/og/blog-how-much-do-faceless-youtube-channels-make.jpg"
fi

if [[ "$WHAT" == all || "$WHAT" == nov-24 ]]; then
  # /compare/creatvid-vs-invideo, /alternatives/invideo (both draft until the
  # owner approves), /blog/best-ai-video-generators-for-shorts and
  # /blog/best-ai-tools-for-tiktok. No clips are cut or generated: the posts'
  # CreatVid cards reuse live web copies (knight-dragon, gameplay-reddit-story).
  # Covers and OG cards are drawn by Remotion from lib/content (frame 0 complete).
  og_card VsInvideoOg "$DEST/og/compare-creatvid-vs-invideo.jpg"
  # v2 (same day): credit-cost and voice-language rows corrected after the audit; v1 was already live.
  og_card VsInvideoOg "$DEST/og/compare-creatvid-vs-invideo-v2.jpg"
  og_card InvideoAlternativesOg "$DEST/og/alternatives-invideo.jpg"
  video BestShortsCover "$DEST/blog/best-ai-video-generators-for-shorts/cover.mp4"
  poster BestShortsCover 0 "$DEST/blog/best-ai-video-generators-for-shorts/cover.webp"
  og_from_cover BestShortsCover 0 "$DEST/og/blog-best-ai-video-generators-for-shorts.jpg"
  video BestTiktokCover "$DEST/blog/best-ai-tools-for-tiktok/cover.mp4"
  poster BestTiktokCover 0 "$DEST/blog/best-ai-tools-for-tiktok/cover.webp"
  og_from_cover BestTiktokCover 0 "$DEST/og/blog-best-ai-tools-for-tiktok.jpg"
fi

if [[ "$WHAT" == all || "$WHAT" == nov-25 ]]; then
  # /blog/how-to-make-money-with-ai-videos (B56) and the /for/youtube-shorts
  # refresh (its OG card is unchanged). No clips are cut or generated: the
  # post's ClientSamples reuse the live sneaker UGC and bakery AI Film web
  # copies. The cover is drawn by Remotion from lib/content/ai-video-income.ts
  # (frame 0 complete: all seven routes on screen, row 1 lit).
  video AiIncomeCover "$DEST/blog/how-to-make-money-with-ai-videos/cover.mp4"
  poster AiIncomeCover 0 "$DEST/blog/how-to-make-money-with-ai-videos/cover.webp"
  og_from_cover AiIncomeCover 0 "$DEST/og/blog-how-to-make-money-with-ai-videos.jpg"
fi

if [[ "$WHAT" == all || "$WHAT" == nov-27 ]]; then
  # /videos/ai-fantasy (N41), /blog/fantasy-story-ideas (B57) and
  # /blog/youtube-automation (B48). No clips are cut or generated: the niche
  # and the ideas post reuse the live knight-dragon, dragon-egg and
  # koi-dragon web copies. The OG card reads their posters from R2; the
  # covers are drawn by Remotion (frame 0 complete: every card or step on
  # screen, the first one lit), the automation steps from
  # lib/content/youtube-automation.ts.
  og_card AiFantasyOg "$DEST/og/niche-ai-fantasy.jpg"
  video FantasyIdeasCover "$DEST/blog/fantasy-story-ideas/cover.mp4"
  poster FantasyIdeasCover 0 "$DEST/blog/fantasy-story-ideas/cover.webp"
  og_from_cover FantasyIdeasCover 0 "$DEST/og/blog-fantasy-story-ideas.jpg"
  video AutomationCover "$DEST/blog/youtube-automation/cover.mp4"
  poster AutomationCover 0 "$DEST/blog/youtube-automation/cover.webp"
  og_from_cover AutomationCover 0 "$DEST/og/blog-youtube-automation.jpg"
fi

if [[ "$WHAT" == all || "$WHAT" == nov-29 ]]; then
  # /tools/retention-calculator (T29) and /blog/audience-retention (B36).
  # No paid API calls. One showcase cut: modes-moving (Moving Image, 16:9,
  # 6 s, no audio) is used whole from 0.3 s, past the fade-in, because its
  # caption is the opening line the post uses as an example ("Deep inside
  # the Great Pyramid, there's a chamber no one has ever entered"). Kept
  # 16:9 at 960 px, so it doesn't go through web_cut's 9:16 path. The OG
  # card and cover are drawn by Remotion from lib/content/retention.ts
  # (cover frame 0 complete: all six graph shapes on screen, the first lit).
  curl -sSfL "https://media.creatvid.com/assets/showcase/landing/modes/modes-moving.mp4?v=1" -o "$TMP/modes-moving.mp4"
  mkdir -p "$DEST/blog/audience-retention"
  ffmpeg -y -loglevel error -ss 0.3 -i "$TMP/modes-moving.mp4" -vf "scale=960:-2,fps=24" -an \
    -c:v libx264 -crf 27 -preset slow -pix_fmt yuv420p -movflags +faststart "$DEST/blog/audience-retention/pyramid-hook-web.mp4"
  small_poster "$DEST/blog/audience-retention/pyramid-hook-web.mp4" "$DEST/blog/audience-retention/pyramid-hook.webp"
  og_card RetentionOg "$DEST/og/tool-retention-calculator.jpg"
  video RetentionCover "$DEST/blog/audience-retention/cover.mp4"
  poster RetentionCover 0 "$DEST/blog/audience-retention/cover.webp"
  og_from_cover RetentionCover 0 "$DEST/og/blog-audience-retention.jpg"
fi

find "$DEST" -type f -newer "$ENTRY" -exec ls -lh {} \; 2>/dev/null || find "$DEST" -type f -exec ls -lh {} \;
echo "Upload to R2 under assets/tools-assets/ (same relative paths as $DEST)."
echo "Use a new file name when replacing a published file, then update the reference in lib/content/."
