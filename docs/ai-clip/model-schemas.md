# AI Clip candidate models: input overview

Fetched 2026-11-02T06:46:36.845Z by `scripts/fetch-ai-clip-schemas.mjs` (read-only). Full schemas: `model-schemas.json`.

Prices are not in Replicate's API. Fill the price column from each model page before the AI Clip registry is built.

| Model | Duration | Resolution | Aspect | Image inputs | Audio | Other |
|---|---|---|---|---|---|---|
| [google/veo-3.1](https://replicate.com/google/veo-3.1) | duration: 4/6/8 (default 8) | resolution: 720p/1080p (default 1080p) | aspect_ratio: 16:9/9:16 (default 16:9) | image; last_frame; reference_images[] | generate_audio (default true) | negative_prompt; seed |
| [google/veo-3.1-fast](https://replicate.com/google/veo-3.1-fast) | duration: 4/6/8 (default 8) | resolution: 720p/1080p (default 1080p) | aspect_ratio: 16:9/9:16 (default 16:9) | image; last_frame | generate_audio (default true) | negative_prompt; seed |
| [google/veo-3.1-lite](https://replicate.com/google/veo-3.1-lite) | duration: 4/6/8 (default 8) | resolution: 720p/1080p (default 720p) | aspect_ratio: 16:9/9:16 (default 16:9) | image; last_frame | — | seed |
| [bytedance/seedance-2.0](https://replicate.com/bytedance/seedance-2.0) | duration: -1–15 (default 5) | resolution: 480p/720p/1080p/4k (default 720p) | aspect_ratio: 16:9/4:3/1:1/3:4/9:16/21:9/9:21/adaptive (default 16:9) | image (default null); last_frame_image (default null); reference_images[]; reference_videos[]; reference_audios[] | reference_audios[]; generate_audio (default true) | seed (default null) |
| [bytedance/seedance-2.0-fast](https://replicate.com/bytedance/seedance-2.0-fast) | duration: -1–15 (default 5) | resolution: 480p/720p (default 720p) | aspect_ratio: 16:9/4:3/1:1/3:4/9:16/21:9/9:21/adaptive (default 16:9) | image; last_frame_image; reference_images[]; reference_videos[]; reference_audios[] | reference_audios[]; generate_audio (default true) | seed |
| [kwaivgi/kling-v4.0](https://replicate.com/kwaivgi/kling-v4.0) | duration: 3–30 (default 5) | resolution: 720p/1080p (default 1080p) | aspect_ratio: 16:9/9:16/1:1/21:9 (default 16:9) | start_image (default null); middle_images[]; end_image (default null); reference_images[]; reference_videos[] | — | — |
| [kwaivgi/kling-v3-video](https://replicate.com/kwaivgi/kling-v3-video) | duration: 3–15 (default 5) | — | aspect_ratio: 16:9/9:16/1:1 (default 16:9) | start_image (default null); end_image (default null) | generate_audio (default false) | negative_prompt (default "") |
| [kwaivgi/kling-v3-omni-video](https://replicate.com/kwaivgi/kling-v3-omni-video) | duration: 3–15 (default 5) | — | aspect_ratio: 16:9/9:16/1:1 (default 16:9) | start_image (default null); end_image (default null); reference_images[]; reference_video (default null); video_reference_type: feature/base (default feature) | keep_original_sound (default true); generate_audio (default false) | — |
| [openai/sora-2](https://replicate.com/openai/sora-2) | seconds: 4/8/12 (default 4) | — | aspect_ratio: portrait/landscape (default portrait) | input_reference | — | — |
| [openai/sora-2-pro](https://replicate.com/openai/sora-2-pro) | seconds: 4/8/12 (default 4) | resolution: standard/high (default standard) | aspect_ratio: portrait/landscape (default portrait) | input_reference | — | — |
| [minimax/hailuo-2.3](https://replicate.com/minimax/hailuo-2.3) | duration: 6/10 (default 6) | resolution: 768p/1080p (default 768p) | — | first_frame_image | — | — |
| [minimax/hailuo-2.3-fast](https://replicate.com/minimax/hailuo-2.3-fast) | duration: 6/10 (default 6) | resolution: 768p/1080p (default 768p) | — | first_frame_image | — | — |
| [wan-video/wan-2.7-t2v](https://replicate.com/wan-video/wan-2.7-t2v) | duration: 2–15 (default 5) | resolution: 720p/1080p (default 1080p) | aspect_ratio: 16:9/9:16/1:1/4:3/3:4 (default 16:9) | — (text only) | audio | negative_prompt (default ""); seed |
| [wan-video/wan-2.7-i2v](https://replicate.com/wan-video/wan-2.7-i2v) | duration: 2–15 (default 5) | resolution: 720p/1080p (default 1080p) | — | first_frame; last_frame | audio | negative_prompt (default ""); seed |
| [wan-video/wan-2.5-i2v](https://replicate.com/wan-video/wan-2.5-i2v) | duration: 5/10 (default 5) | resolution: 480p/720p/1080p (default 720p) | — | image | audio | negative_prompt (default ""); seed |
| [alibaba/wan-3](https://replicate.com/alibaba/wan-3) | duration: 2–30 (default 5) | resolution: 480p/720p/1080p (default 1080p) | aspect_ratio: adaptive/16:9/9:16/1:1/4:3/3:4 (default adaptive) | image (default null) | — | negative_prompt (default ""); seed (default null) |
| [alibaba/happyhorse-1.1](https://replicate.com/alibaba/happyhorse-1.1) | duration: 3/4/5/6/7/8/9/10/11/12/13/14/15 (default 5) | resolution: 720p/1080p (default 1080p) | aspect_ratio: 16:9/9:16/1:1/4:3/3:4 (default 16:9) | images[] | — | seed (default null) |
| [xai/grok-imagine-video-1.5](https://replicate.com/xai/grok-imagine-video-1.5) | duration: 1–15 (default 5) | resolution: 720p/480p (default 720p) | aspect_ratio: auto/16:9/4:3/1:1/9:16/3:4/3:2/2:3 (default auto) | image | — | — |
| [runwayml/gen-4.5](https://replicate.com/runwayml/gen-4.5) | duration: 5/10 (default 5) | — | aspect_ratio: 16:9/9:16/4:3/3:4/1:1/21:9 (default 16:9) | image | — | seed |
| [vidu/q3-pro](https://replicate.com/vidu/q3-pro) | duration: 1–16 (default 5) | resolution: 540p/720p/1080p (default 720p) | aspect_ratio: 16:9/9:16/3:4/4:3/1:1 (default 16:9) | start_image; end_image | audio (default true) | seed |
| [luma/ray-3.2](https://replicate.com/luma/ray-3.2) | duration: 5/10 (default 5) | resolution: 540p/720p/1080p (default 720p) | aspect_ratio: 9:16/3:4/1:1/4:3/16:9/21:9 (default 16:9) | start_image (default null); end_image (default null) | — | — |
| [pixverse/pixverse-v6](https://replicate.com/pixverse/pixverse-v6) | duration: 5/8/10/15 (default 5) | quality: 360p/540p/720p/1080p (default 540p) | aspect_ratio: 16:9/9:16/1:1 (default 16:9) | image; last_frame_image | generate_audio_switch (default false) | negative_prompt (default ""); seed |
| [prunaai/p-video-2-pro](https://replicate.com/prunaai/p-video-2-pro) | duration: 5–15 (default 5) | resolution: 480p/768p/1080p/2k/4k (default 768p) | aspect_ratio: 16:9/9:16/4:3/3:4/3:2/2:3/1:1 (default 16:9) | image; last_frame_image | — | prompt_upsampler: off/turbo/max (default turbo); seed; enable_safety_filter (default false) |
| [prunaai/p-video-2-pro-reference](https://replicate.com/prunaai/p-video-2-pro-reference) | duration: 5–15 (default 5) | resolution: 768p/480p/1080p/2k/4k (default 768p) | aspect_ratio: adaptive/16:9/9:16/4:3/3:4/3:2/2:3/1:1 (default 16:9) | image[]; first_frame_image; last_frame_image | audio[]; keep_audio (default false) | seed; prompt_upsampler: turbo/max/off (default turbo); enable_safety_filter (default false) |

## Prices (owner fills from each Replicate model page)

| Model | USD per second (by resolution / audio) | Notes |
|---|---|---|
| google/veo-3.1 | | |
| google/veo-3.1-fast | | |
| google/veo-3.1-lite | | |
| bytedance/seedance-2.0 | | |
| bytedance/seedance-2.0-fast | | |
| kwaivgi/kling-v4.0 | | |
| kwaivgi/kling-v3-video | | |
| kwaivgi/kling-v3-omni-video | | |
| openai/sora-2 | | |
| openai/sora-2-pro | | |
| minimax/hailuo-2.3 | | |
| minimax/hailuo-2.3-fast | | |
| wan-video/wan-2.7-t2v | | |
| wan-video/wan-2.7-i2v | | |
| wan-video/wan-2.5-i2v | | |
| alibaba/wan-3 | | |
| alibaba/happyhorse-1.1 | | |
| xai/grok-imagine-video-1.5 | | |
| runwayml/gen-4.5 | | |
| vidu/q3-pro | | |
| luma/ray-3.2 | | |
| pixverse/pixverse-v6 | | |
| prunaai/p-video-2-pro | | |
| prunaai/p-video-2-pro-reference | | |
