import type { TranscriptionStepResult } from "@/lib/captions/types";
import {
  avatarPresetFromObjectKey,
} from "@/lib/avatar/presets";
import {
  DEFAULT_CAPTION_SETTINGS,
  type CaptionSettings,
} from "@/lib/captions/styles";
import { buildSyntheticTranscriptFromScript } from "@/lib/captions/synthetic-transcript";
import { persistVoiceMp3 } from "@/lib/elevenlabs/persist-voice-audio";
import { transcribeAudioFromUrl } from "@/lib/elevenlabs/speech-to-text";
import { ELEVEN_TTS_MODEL, synthesizeSpeechToMp3 } from "@/lib/elevenlabs/synthesize";
import type { VoiceoverStepResult } from "@/lib/elevenlabs/voice-step-result";
import {
  getGameplayClipById,
  resolveGameplayClipUrl,
} from "@/lib/gameplay/catalog";
import {
  generateAndPersistBackgroundMusic,
  type BackgroundMusicStepResult,
} from "@/lib/music/persist-background-music";
import {
  DEFAULT_MUSIC_SETTINGS,
  type MusicSettings,
} from "@/lib/music/catalog";
import { alignScenesToTranscript } from "@/lib/remotion/scene-alignment";
import { buildMainVideoInputProps } from "@/lib/remotion/build-input-props";
import { VIDEO_FPS } from "@/lib/remotion/composition-config";
import type { VisualTransitionPresetId } from "@/lib/remotion/transitions";
import type { VisualTransformPresetId } from "@/lib/remotion/transforms";
import {
  triggerRemotionRender,
  waitForRemotionRender,
  type LambdaRenderHandle,
  type LambdaRenderResult,
} from "@/lib/remotion/render-lambda";
import {
  composeStyledImagePrompt,
  generateAndPersistSceneImage,
  type SceneImageResult,
} from "@/lib/scene-images/persist-scene-image";
import {
  fullAiClipDurationSeconds,
  fullAiQualityToResolution,
  generateAndPersistSceneVideo,
  type FullAiQualityId,
  type SceneVideoResult,
} from "@/lib/scene-videos/persist-scene-video";
import {
  avatarQualityToResolution,
  generateAndPersistAvatarVideo,
  type AvatarQualityId,
} from "@/lib/scene-videos/persist-avatar-video";
import {
  composeTalkingCharacterImagePrompt,
  generateAndPersistTalkingCharacterVideo,
  talkingCharacterQualityToResolution,
  type TalkingCharacterQualityId,
  type TalkingCharacterVoiceSource,
} from "@/lib/scene-videos/persist-talking-character-video";
import { generateAndPersistStockSceneVideo } from "@/lib/stock-video/persist-stock-video";
import {
  DEFAULT_STOCK_SETTINGS,
  type StockSearchSettings,
} from "@/lib/stock-video/types";
import type {
  VideoGenerationFullAiQualityId,
  VideoGenerationImageQualityId,
  VideoGenerationAvatarQualityId,
  VideoGenerationTalkingCharacterQualityId,
  VideoGenerationTalkingCharacterVoiceSource,
  VideoGenerationScene,
  VideoGenerationTranscript,
} from "@/lib/types/database";
import { generateVideoScriptPack } from "@/lib/video-script/generate-script-pack";
import type { VideoScriptPack } from "@/lib/video-script/types";
import {
  markGenerationFailed,
  persistImagesAndStartRendering,
  persistImagesAndStartVideoing,
  persistAvatarVideoAndStartRendering,
  persistGameplayVideoAndStartRendering,
  persistMusicResult,
  persistRenderHandle,
  persistScriptResult,
  persistTranscriptResult,
  persistVideoAndComplete,
  persistVoiceResult,
} from "@/lib/video-generations/persist";
import { NonRetriableError } from "inngest";
import { inngest } from "./client";

/** `moving_ai` -> stills; `full_ai` -> generated clips; `stock` -> provider clips; `avatar` / `talking_character` -> presenter clips. */
export type VideoGenerationMode =
  | "moving_ai"
  | "full_ai"
  | "stock"
  | "avatar"
  | "talking_character"
  | "gameplay";

/** Output aspect ratio — forwarded to Flux Schnell for every scene image. */
export type VideoGenerationAspect = "9:16" | "16:9" | "1:1";

function fullAiQualityToImageQuality(
  quality: VideoGenerationFullAiQualityId | null | undefined,
): VideoGenerationImageQualityId {
  return quality === "ultra_high" ? "ultra_high" : "high";
}

function scenesForTiming(script: VideoScriptPack): VideoGenerationScene[] {
  return script.scenes.map((scene) => ({
    index: scene.index,
    voiceover: scene.voiceover,
    imagePrompt: scene.imagePrompt,
    stockSearchQuery: scene.stockSearchQuery ?? null,
    image: null,
    video: null,
  }));
}

function transcriptDurationSeconds(transcript: VideoGenerationTranscript): number {
  if (transcript.audioDurationSecs && transcript.audioDurationSecs > 0) {
    return transcript.audioDurationSecs;
  }
  return transcript.words.reduce((max, word) => Math.max(max, word.end), 0);
}

function sceneClipDurationMap(params: {
  script: VideoScriptPack;
  transcript: VideoGenerationTranscript;
  totalDurationSeconds: 30 | 60 | 90;
}): Map<number, number> {
  const aligned = alignScenesToTranscript(
    scenesForTiming(params.script),
    params.transcript,
  );
  const sourceDuration = Math.max(
    0.1,
    transcriptDurationSeconds(params.transcript) ||
      aligned[aligned.length - 1]?.endSec ||
      params.totalDurationSeconds,
  );
  const timingScale = params.totalDurationSeconds / sourceDuration;
  return new Map(
    aligned.map((scene) => [
      scene.index,
      Math.max(
        1,
        Math.min(10, Math.round((scene.endSec - scene.startSec) * timingScale)),
      ),
    ]),
  );
}

export type VideoGenerationRequestedEvent = {
  name: "app/video.generation.requested";
  data: {
    /** Pre-inserted DB row id. Also used as the R2 folder for every asset. */
    generationId: string;
    userId: string;
    prompt: string;
    generationMode: VideoGenerationMode;
    durationSeconds: 30 | 60 | 90;
    scriptMode: boolean;
    videoStyle: string | null;
    imageQuality?: VideoGenerationImageQualityId | null;
    fullAiQuality?: VideoGenerationFullAiQualityId | null;
    stockSettings?: StockSearchSettings | null;
    avatarPresetId?: string | null;
    avatarQuality?: VideoGenerationAvatarQualityId | null;
    talkingCharacterQuality?: VideoGenerationTalkingCharacterQualityId | null;
    talkingCharacterVoiceSource?: VideoGenerationTalkingCharacterVoiceSource | null;
    gameplayGameId?: string | null;
    gameplayClipId?: string | null;
    elevenLabsVoiceId: string | null;
    /**
     * Catalog id from `lib/music/catalog.ts`, or `"none"` / null. Kept in the
     * payload so the form keeps working — the music step is currently
     * disabled in the pipeline.
     */
    musicTrackId: string | null;
    musicSettings?: MusicSettings | null;
    /** Catalog id from `lib/captions/styles.ts`. */
    captionStyleId: string | null;
    captionSettings?: CaptionSettings | null;
    transitionPreset?: VisualTransitionPresetId | null;
    transformPreset?: VisualTransformPresetId | null;
    aspect: VideoGenerationAspect;
  };
};

function toNonRetriableVoiceError(error: unknown): NonRetriableError | null {
  if (!(error instanceof Error)) {
    return null;
  }

  const message = error.message;
  if (
    message.includes("Missing ELEVENLABS_API_KEY") ||
    message.includes("Missing R2_BUCKET_NAME") ||
    message.includes("Missing R2_PUBLIC_BASE_URL") ||
    message.includes("R2 is not configured")
  ) {
    return new NonRetriableError(message, { cause: error });
  }

  const maybeStatusCode = error as Error & { statusCode?: number };
  if (maybeStatusCode.statusCode === 402) {
    return new NonRetriableError(message, { cause: error });
  }

  return null;
}

function toNonRetriableImageError(error: unknown): NonRetriableError | null {
  if (!(error instanceof Error)) {
    return null;
  }
  const message = error.message;
  if (
    message.includes("Missing REPLICATE_API_TOKEN") ||
    message.includes("Missing R2_BUCKET_NAME") ||
    message.includes("Missing R2_PUBLIC_BASE_URL") ||
    message.includes("R2 is not configured")
  ) {
    return new NonRetriableError(message, { cause: error });
  }
  if (
    message.includes("Replicate request failed: 401") ||
    message.includes("Replicate request failed: 402") ||
    message.includes("Replicate request failed: 403") ||
    message.includes("Replicate request failed: 422") ||
    message.includes("Replicate P-Video request failed: 401") ||
    message.includes("Replicate P-Video request failed: 402") ||
    message.includes("Replicate P-Video request failed: 403") ||
    message.includes("Replicate P-Video request failed: 422") ||
    message.includes("Replicate P-Video Avatar request failed: 401") ||
    message.includes("Replicate P-Video Avatar request failed: 402") ||
    message.includes("Replicate P-Video Avatar request failed: 403") ||
    message.includes("Replicate P-Video Avatar request failed: 422")
  ) {
    return new NonRetriableError(message, { cause: error });
  }
  return null;
}

function toNonRetriableStockError(error: unknown): NonRetriableError | null {
  if (!(error instanceof Error)) {
    return null;
  }
  const message = error.message;
  if (
    message.includes("Missing PEXELS_API_KEY") ||
    message.includes("Missing PIXABAY_API_KEY") ||
    message.includes("Missing R2_BUCKET_NAME") ||
    message.includes("Missing R2_PUBLIC_BASE_URL") ||
    message.includes("R2 is not configured") ||
    message.includes("Pexels video search failed: 401") ||
    message.includes("Pexels video search failed: 403") ||
    message.includes("Pexels video search failed: 429") ||
    message.includes("Pixabay video search failed: 401") ||
    message.includes("Pixabay video search failed: 403") ||
    message.includes("Pixabay video search failed: 429")
  ) {
    return new NonRetriableError(message, { cause: error });
  }
  return null;
}

function toNonRetriableRenderError(error: unknown): NonRetriableError | null {
  if (!(error instanceof Error)) return null;
  const message = error.message;
  if (
    message.includes("Missing REMOTION_AWS_REGION") ||
    message.includes("Missing REMOTION_FUNCTION_NAME") ||
    message.includes("Missing REMOTION_SERVE_URL")
  ) {
    return new NonRetriableError(message, { cause: error });
  }
  return null;
}

export default inngest.createFunction(
  {
    id: "generate-video",
    name: "Generate Video",
    triggers: [{ event: "app/video.generation.requested" }],
    /**
     * Cap how many video generations may run at once. Each Lambda render
     * uses several parallel worker invocations, so two simultaneous renders
     * compete for the same AWS Lambda concurrency pool and produce
     * "Rate Exceeded" errors. Override via INNGEST_GENERATE_VIDEO_CONCURRENCY
     * if your account quota is comfortably high.
     */
    concurrency:
      Number(process.env.INNGEST_GENERATE_VIDEO_CONCURRENCY ?? 1) || 1,
    /**
     * Up to 4 retries with exponential backoff for the WHOLE function. The
     * non-rendering steps (script / TTS / STT / images) are wrapped in
     * `NonRetriableError`s for permanent failures, so retries here only
     * fire on transient issues — most importantly AWS Lambda throttling
     * surfaced as `LambdaRateLimitError`.
     */
    retries: 4,
    /**
     * Terminal failure handler — marks the DB row as failed after Inngest has
     * exhausted retries. The original event payload is on `event.data.event`.
     */
    onFailure: async ({ event, error }) => {
      const generationId =
        (event.data.event?.data as { generationId?: string } | undefined)
          ?.generationId ?? null;
      if (!generationId) {
        return;
      }
      const message =
        error instanceof Error ? error.message : "Generation failed.";
      await markGenerationFailed(generationId, message);
    },
  },
  async ({ event, step }) => {
    const {
      generationId,
      userId,
      prompt,
      generationMode,
      durationSeconds,
      scriptMode,
      videoStyle,
      imageQuality = null,
      fullAiQuality = "high",
      stockSettings = DEFAULT_STOCK_SETTINGS,
      avatarPresetId = null,
      avatarQuality = "high",
      talkingCharacterQuality = "high",
      talkingCharacterVoiceSource = "manual",
      gameplayClipId = null,
      elevenLabsVoiceId,
      musicTrackId,
      musicSettings = DEFAULT_MUSIC_SETTINGS,
      captionStyleId,
      captionSettings = DEFAULT_CAPTION_SETTINGS,
      transitionPreset = null,
      transformPreset = null,
      aspect,
    } = event.data;

    if (generationMode === "avatar" && !elevenLabsVoiceId) {
      throw new NonRetriableError("Avatar video generation requires a voiceover.");
    }
    if (generationMode === "gameplay" && !elevenLabsVoiceId) {
      throw new NonRetriableError("Gameplay video generation requires a voiceover.");
    }
    if (
      generationMode === "talking_character" &&
      talkingCharacterVoiceSource === "manual" &&
      !elevenLabsVoiceId
    ) {
      throw new NonRetriableError(
        "Manual talking-character generation requires a voiceover.",
      );
    }

    // ─── 1. Script ────────────────────────────────────────────────────────
    const renderTransitionPreset: VisualTransitionPresetId | null =
      generationMode === "moving_ai"
        ? transitionPreset ?? "whip_slide"
        : generationMode === "full_ai"
          ? transitionPreset ?? "dreamy_zoom"
          : generationMode === "talking_character"
            ? transitionPreset ?? "ripple_warp"
            : null;
    const renderTransformPreset: VisualTransformPresetId | null =
      generationMode === "moving_ai" ? transformPreset : null;

    const scriptResult = await step.run(
      "generate-video-script",
      async (): Promise<VideoScriptPack> => {
        return await generateVideoScriptPack({
          prompt,
          scriptMode,
          durationSeconds,
          videoStyle,
          visualMode: generationMode === "stock" ? "stock" : "generated",
        });
      },
    );

    await step.run("persist-script", async () => {
      await persistScriptResult(
        generationId,
        scriptResult,
        elevenLabsVoiceId ? "voicing" : "transcribing",
      );
    });

    // ─── 2. Voice (TTS) ───────────────────────────────────────────────────
    const voiceResult: VoiceoverStepResult | null = elevenLabsVoiceId
      ? await step.run(
          "generate-voice-elevenlabs-tts",
          async (): Promise<VoiceoverStepResult> => {
            try {
              const text = scriptResult.fullVoiceoverScript;
              const buffer = await synthesizeSpeechToMp3({
                text,
                elevenLabsVoiceId,
              });
              const persisted = await persistVoiceMp3({
                userId,
                generationId,
                buffer,
              });
              return {
                format: "audio/mpeg",
                audioUrl: persisted.audioUrl,
                audioObjectKey: persisted.audioObjectKey,
                audioMp3Base64: persisted.audioMp3Base64,
                elevenLabsVoiceId,
                modelId: ELEVEN_TTS_MODEL,
                characterCount: text.length,
              };
            } catch (error) {
              const nonRetriable = toNonRetriableVoiceError(error);
              if (nonRetriable) {
                throw nonRetriable;
              }
              throw error;
            }
          },
        )
      : null;

    if (voiceResult) {
      await step.run("persist-voice", async () => {
        await persistVoiceResult(generationId, voiceResult);
      });
    }

    // ─── 3. Transcript / Captions (STT) ───────────────────────────────────
    const transcriptResult = await step.run(
      voiceResult
        ? "transcribe-voice-with-elevenlabs-stt"
        : "build-script-timed-transcript",
      async (): Promise<TranscriptionStepResult> => {
        if (!voiceResult) {
          return buildSyntheticTranscriptFromScript({
            script: scriptResult,
            durationSeconds,
          });
        }
        if (!voiceResult.audioUrl) {
          throw new NonRetriableError(
            "STT requires the voice MP3 to be hosted at a public URL; R2 is not configured.",
          );
        }
        try {
          return await transcribeAudioFromUrl({ audioUrl: voiceResult.audioUrl });
        } catch (error) {
          const nonRetriable = toNonRetriableVoiceError(error);
          if (nonRetriable) {
            throw nonRetriable;
          }
          throw error;
        }
      },
    );

    await step.run("persist-transcript", async () => {
      await persistTranscriptResult(
        generationId,
        transcriptResult,
        musicTrackId ? "music" : "imaging",
      );
    });

    // ─── 4. Scene images (Flux Schnell, parallel per scene) ───────────────
    const musicResult = await step.run(
      "generate-and-persist-background-music",
      async (): Promise<BackgroundMusicStepResult | null> => {
        try {
          return await generateAndPersistBackgroundMusic({
            userId,
            generationId,
            musicTrackId,
            title: scriptResult.title,
            videoPrompt: prompt,
            durationSeconds,
          });
        } catch (error) {
          const nonRetriable = toNonRetriableVoiceError(error);
          if (nonRetriable) {
            throw nonRetriable;
          }
          throw error;
        }
      },
    );

    await step.run("persist-music", async () => {
      await persistMusicResult(generationId, musicResult);
    });

    const imageResults: SceneImageResult[] =
      generationMode === "stock" ||
      generationMode === "avatar" ||
      generationMode === "gameplay"
        ? []
        : generationMode === "talking_character"
          ? talkingCharacterVoiceSource === "video"
            ? await Promise.all(
                scriptResult.scenes.map((scene) => {
                  const sceneIdPadded = String(scene.index).padStart(2, "0");
                  return step.run(
                    `generate-talking-character-image-scene-${sceneIdPadded}`,
                    async (): Promise<SceneImageResult> => {
                      try {
                        return await generateAndPersistSceneImage({
                          userId,
                          generationId,
                          sceneIndex: scene.index,
                          prompt: composeTalkingCharacterImagePrompt({
                            prompt: `${prompt}\nScene direction: ${scene.imagePrompt}`,
                            title: scriptResult.title,
                            aspect,
                          }),
                          aspectRatio: aspect,
                          imageModelId: "black-forest-labs/flux-2-max",
                        });
                      } catch (error) {
                        const nonRetriable = toNonRetriableImageError(error);
                        if (nonRetriable) {
                          throw nonRetriable;
                        }
                        throw error;
                      }
                    },
                  );
                }),
              )
            : [
                await step.run(
                  "generate-talking-character-anchor-image",
                  async (): Promise<SceneImageResult> => {
                    try {
                      return await generateAndPersistSceneImage({
                        userId,
                        generationId,
                        sceneIndex: 1,
                        prompt: composeTalkingCharacterImagePrompt({
                          prompt,
                          title: scriptResult.title,
                          aspect,
                        }),
                        aspectRatio: aspect,
                        imageModelId: "black-forest-labs/flux-2-max",
                      });
                    } catch (error) {
                      const nonRetriable = toNonRetriableImageError(error);
                      if (nonRetriable) {
                        throw nonRetriable;
                      }
                      throw error;
                    }
                  },
                ),
              ]
        : await Promise.all(
            scriptResult.scenes.map((scene) => {
              const sceneIdPadded = String(scene.index).padStart(2, "0");
              const sceneImageQuality =
                generationMode === "full_ai"
                  ? fullAiQualityToImageQuality(fullAiQuality)
                  : imageQuality;
              return step.run(
                `generate-image-scene-${sceneIdPadded}`,
                async (): Promise<SceneImageResult> => {
                  try {
                    return await generateAndPersistSceneImage({
                      userId,
                      generationId,
                      sceneIndex: scene.index,
                      prompt: composeStyledImagePrompt(scene.imagePrompt, videoStyle),
                      aspectRatio: aspect,
                      imageQuality: sceneImageQuality,
                    });
                  } catch (error) {
                    const nonRetriable = toNonRetriableImageError(error);
                    if (nonRetriable) {
                      throw nonRetriable;
                    }
                    throw error;
                  }
                },
              );
            }),
          );

    // ─── 5. Persist scenes + transition to 'rendering' ────────────────────
    const videoResults: SceneVideoResult[] =
      generationMode === "full_ai"
        ? await (async () => {
            await step.run("persist-images-and-mark-videoing", async () => {
              await persistImagesAndStartVideoing(
                generationId,
                scriptResult,
                imageResults,
              );
            });

            const clipDurationSeconds = fullAiClipDurationSeconds({
              totalDurationSeconds: durationSeconds,
              sceneCount: scriptResult.scenes.length,
            });
            const clipDurationBySceneIndex = sceneClipDurationMap({
              script: scriptResult,
              transcript: transcriptResult,
              totalDurationSeconds: durationSeconds,
            });
            const resolution = fullAiQualityToResolution(
              fullAiQuality as FullAiQualityId,
            );
            const imageBySceneIndex = new Map(
              imageResults.map((image) => [image.sceneIndex, image]),
            );

            return await Promise.all(
              scriptResult.scenes.map((scene) => {
                const sceneIdPadded = String(scene.index).padStart(2, "0");
                return step.run(
                  `develop-video-from-image-scene-${sceneIdPadded}`,
                  async (): Promise<SceneVideoResult> => {
                    try {
                      const image = imageBySceneIndex.get(scene.index);
                      if (!image?.imageUrl) {
                        throw new Error(
                          `Missing image anchor for Full AI scene ${scene.index}.`,
                        );
                      }
                      return await generateAndPersistSceneVideo({
                        userId,
                        generationId,
                        sceneIndex: scene.index,
                        imageUrl: image.imageUrl,
                        prompt: composeStyledImagePrompt(scene.imagePrompt, videoStyle),
                        videoStyle,
                        durationSeconds:
                          clipDurationBySceneIndex.get(scene.index) ??
                          clipDurationSeconds,
                        resolution,
                      });
                    } catch (error) {
                      const nonRetriable = toNonRetriableImageError(error);
                      if (nonRetriable) {
                        throw nonRetriable;
                      }
                      throw error;
                    }
                  },
                );
              }),
            );
          })()
          : generationMode === "stock"
          ? await (async () => {
              await step.run("persist-script-scenes-and-mark-videoing", async () => {
                await persistImagesAndStartVideoing(generationId, scriptResult, []);
              });

              const clipDurationSeconds = fullAiClipDurationSeconds({
                totalDurationSeconds: durationSeconds,
                sceneCount: scriptResult.scenes.length,
              });
              const clipDurationBySceneIndex = sceneClipDurationMap({
                script: scriptResult,
                transcript: transcriptResult,
                totalDurationSeconds: durationSeconds,
              });
              const usedSourceIds = new Set<string>();
              const providerOrder = [
                stockSettings?.primaryProvider ?? "pexels",
                stockSettings?.fallbackProvider ?? "pixabay",
              ].filter(
                (provider, index, providers) =>
                  providers.indexOf(provider) === index,
              );
              const results: SceneVideoResult[] = [];

              for (const scene of scriptResult.scenes) {
                const sceneIdPadded = String(scene.index).padStart(2, "0");
                const result = await step.run(
                  `find-and-persist-stock-video-scene-${sceneIdPadded}`,
                  async (): Promise<SceneVideoResult> => {
                    try {
                      return await generateAndPersistStockSceneVideo({
                        userId,
                        generationId,
                        scene,
                        title: scriptResult.title,
                        originalPrompt: prompt,
                        aspect,
                        targetDurationSeconds:
                          clipDurationBySceneIndex.get(scene.index) ??
                          clipDurationSeconds,
                        excludeSourceIds: usedSourceIds,
                        providerOrder,
                      });
                    } catch (error) {
                      const nonRetriable = toNonRetriableStockError(error);
                      if (nonRetriable) {
                        throw nonRetriable;
                      }
                      throw error;
                    }
                  },
                );
                usedSourceIds.add(result.sourceId ?? result.predictionId);
                results.push(result);
              }

              return results;
            })()
          : generationMode === "gameplay"
            ? await (async () => {
                await step.run("persist-script-scenes-and-mark-videoing", async () => {
                  await persistImagesAndStartVideoing(generationId, scriptResult, []);
                });

                const clip = getGameplayClipById(gameplayClipId);
                if (!clip) {
                  throw new NonRetriableError("Invalid gameplay clip selected.");
                }

                const gameplayVideo = await step.run(
                  "resolve-gameplay-video-clip",
                  async (): Promise<SceneVideoResult> => {
                    try {
                      return {
                        sceneIndex: 1,
                        videoUrl: resolveGameplayClipUrl(clip),
                        objectKey: clip.objectKey,
                        predictionId: clip.id,
                        modelId: "r2:gameplay",
                        contentType: "video/mp4",
                        durationSeconds: durationSeconds,
                        resolution: "1080p",
                        sourceId: clip.id,
                        sourceUrl: resolveGameplayClipUrl(clip),
                        sourceDurationSeconds: clip.durationSeconds,
                        muted: true,
                        searchQuery: clip.gameId,
                      };
                    } catch (error) {
                      const message =
                        error instanceof Error
                          ? error.message
                          : "Could not resolve gameplay clip.";
                      throw new NonRetriableError(message, { cause: error });
                    }
                  },
                );
                return [gameplayVideo];
              })()
          : generationMode === "avatar"
            ? await (async () => {
                await step.run("persist-script-scenes-and-mark-avataring", async () => {
                  await persistImagesAndStartVideoing(generationId, scriptResult, []);
                });

                const preset = avatarPresetFromObjectKey(avatarPresetId ?? "");
                if (!preset) {
                  throw new NonRetriableError("Invalid avatar preset selected.");
                }
                if (!voiceResult?.audioUrl) {
                  throw new NonRetriableError(
                    "Avatar video generation requires a public ElevenLabs audio URL.",
                  );
                }

                const resolution = avatarQualityToResolution(
                  avatarQuality as AvatarQualityId,
                );
                const avatarImageUrl = preset.imageUrl;
                const avatarVideo = await step.run(
                  "generate-avatar-video-from-voice",
                  async (): Promise<SceneVideoResult> => {
                    try {
                      return await generateAndPersistAvatarVideo({
                        userId,
                        generationId,
                        avatarImageUrl,
                        avatarPreset: preset,
                        audioUrl: voiceResult.audioUrl!,
                        audioDurationSeconds: transcriptResult.audioDurationSecs,
                        targetDurationSeconds: durationSeconds,
                        resolution,
                      });
                    } catch (error) {
                      const nonRetriable = toNonRetriableImageError(error);
                      if (nonRetriable) {
                        throw nonRetriable;
                      }
                      throw error;
                    }
                  },
                );
                return [avatarVideo];
              })()
            : generationMode === "talking_character"
              ? await (async () => {
                  await step.run("persist-character-image-and-mark-videoing", async () => {
                    await persistImagesAndStartVideoing(
                      generationId,
                      scriptResult,
                      imageResults,
                    );
                  });

                  if (talkingCharacterVoiceSource === "manual" && !voiceResult?.audioUrl) {
                    throw new NonRetriableError(
                      "Manual talking-character generation requires a public ElevenLabs audio URL.",
                    );
                  }

                  const resolution = talkingCharacterQualityToResolution(
                    talkingCharacterQuality as TalkingCharacterQualityId,
                  );
                  const resolvedVoiceSource =
                    (talkingCharacterVoiceSource ??
                      "manual") as TalkingCharacterVoiceSource;

                  if (resolvedVoiceSource === "video") {
                    const clipDurationSeconds = fullAiClipDurationSeconds({
                      totalDurationSeconds: durationSeconds,
                      sceneCount: scriptResult.scenes.length,
                    });
                    const clipDurationBySceneIndex = sceneClipDurationMap({
                      script: scriptResult,
                      transcript: transcriptResult,
                      totalDurationSeconds: durationSeconds,
                    });
                    const imageBySceneIndex = new Map(
                      imageResults.map((image) => [image.sceneIndex, image]),
                    );
                    return await Promise.all(
                      scriptResult.scenes.map((scene) => {
                        const sceneIdPadded = String(scene.index).padStart(2, "0");
                        return step.run(
                          `generate-talking-character-video-scene-${sceneIdPadded}`,
                          async (): Promise<SceneVideoResult> => {
                            try {
                              const image = imageBySceneIndex.get(scene.index);
                              if (!image?.imageUrl) {
                                throw new Error(
                                  `Missing talking-character image for scene ${scene.index}.`,
                                );
                              }
                              return await generateAndPersistTalkingCharacterVideo({
                                userId,
                                generationId,
                                sceneIndex: scene.index,
                                image,
                                prompt,
                                script: scriptResult,
                                speechText: scene.voiceover,
                                voiceSource: resolvedVoiceSource,
                                audioUrl: null,
                                targetDurationSeconds:
                                  clipDurationBySceneIndex.get(scene.index) ??
                                  clipDurationSeconds,
                                resolution,
                              });
                            } catch (error) {
                              const nonRetriable = toNonRetriableImageError(error);
                              if (nonRetriable) {
                                throw nonRetriable;
                              }
                              throw error;
                            }
                          },
                        );
                      }),
                    );
                  }

                  const image = imageResults[0];
                  if (!image?.imageUrl) {
                    throw new NonRetriableError(
                      "Talking-character generation is missing its Flux character image.",
                    );
                  }
                  const characterVideo = await step.run(
                    "generate-talking-character-video-from-image",
                    async (): Promise<SceneVideoResult> => {
                      try {
                        return await generateAndPersistTalkingCharacterVideo({
                          userId,
                          generationId,
                          image,
                          prompt,
                          script: scriptResult,
                          voiceSource: resolvedVoiceSource,
                          audioUrl: voiceResult?.audioUrl ?? null,
                          targetDurationSeconds: durationSeconds,
                          resolution,
                        });
                      } catch (error) {
                        const nonRetriable = toNonRetriableImageError(error);
                        if (nonRetriable) {
                          throw nonRetriable;
                        }
                        throw error;
                      }
                    },
                  );
                  return [characterVideo];
                })()
        : [];

    const persistedScenes =
      generationMode === "avatar"
        ? await step.run("persist-avatar-video-and-mark-rendering", async () => {
            const avatarVideo = videoResults[0];
            if (!avatarVideo) {
              throw new Error("Missing generated avatar video.");
            }
            return await persistAvatarVideoAndStartRendering(
              generationId,
              scriptResult,
              avatarVideo,
            );
          })
        : generationMode === "talking_character" &&
            talkingCharacterVoiceSource === "manual"
          ? await step.run(
              "persist-talking-character-video-and-mark-rendering",
              async () => {
                const characterVideo = videoResults[0];
                if (!characterVideo) {
                  throw new Error("Missing generated talking-character video.");
                }
                return await persistAvatarVideoAndStartRendering(
                  generationId,
                  scriptResult,
                  characterVideo,
                );
              },
            )
        : generationMode === "gameplay"
          ? await step.run("persist-gameplay-video-and-mark-rendering", async () => {
              const gameplayVideo = videoResults[0];
              if (!gameplayVideo) {
                throw new Error("Missing selected gameplay video.");
              }
              return await persistGameplayVideoAndStartRendering(
                generationId,
                scriptResult,
                gameplayVideo,
              );
            })
        : await step.run("persist-scenes-and-mark-rendering", async () => {
            return await persistImagesAndStartRendering(
              generationId,
              scriptResult,
              imageResults,
              videoResults,
            );
          });

    // ─── 6. Build Remotion input props ────────────────────────────────────
    const inputProps = await step.run("build-remotion-input-props", async () => {
      const renderCaptionStyleId =
        generationMode === "gameplay" && (!captionStyleId || captionStyleId === "off")
          ? "tiktok"
          : captionStyleId;
      return buildMainVideoInputProps({
        aspect,
        title: scriptResult.title,
        voiceAudioUrl: voiceResult?.audioUrl ?? "",
        scenes: persistedScenes,
        targetDurationSeconds: durationSeconds,
        transcript: {
          text: transcriptResult.text,
          languageCode: transcriptResult.languageCode,
          modelId: transcriptResult.modelId,
          audioDurationSecs: transcriptResult.audioDurationSecs,
          words: transcriptResult.words.map((w) => ({
            text: w.text,
            start: w.start,
            end: w.end,
            type: w.type,
          })),
        },
        musicTrackId,
        musicAudioUrl: musicResult?.audioUrl ?? null,
        musicSettings,
        captionStyleId: renderCaptionStyleId,
        captionSettings,
        transitionPreset: renderTransitionPreset,
        transformPreset: renderTransformPreset,
        preferSceneVideo:
          generationMode === "full_ai" ||
          generationMode === "stock" ||
          generationMode === "avatar" ||
          generationMode === "talking_character" ||
          generationMode === "gameplay",
        syncSceneVideoToTarget:
          generationMode === "avatar" ||
          (generationMode === "talking_character" &&
            talkingCharacterVoiceSource === "manual"),
        loopSceneVideo: generationMode === "gameplay" && durationSeconds > 30,
      });
    });

    // ─── 7. Trigger Remotion + Lambda render ──────────────────────────────
    const renderHandle = await step.run(
      "trigger-remotion-render",
      async (): Promise<LambdaRenderHandle> => {
        try {
          return await triggerRemotionRender({
            inputProps,
            outName: `${generationId}.mp4`,
          });
        } catch (error) {
          const nonRetriable = toNonRetriableRenderError(error);
          if (nonRetriable) throw nonRetriable;
          throw error;
        }
      },
    );

    await step.run("persist-render-handle", async () => {
      await persistRenderHandle(generationId, renderHandle);
    });

    // ─── 8. Wait for Lambda render to finish ──────────────────────────────
    const renderResult = await step.run(
      "wait-for-remotion-render",
      async (): Promise<LambdaRenderResult> => {
        return await waitForRemotionRender(renderHandle);
      },
    );

    // ─── 9. Persist final MP4 + mark completed ────────────────────────────
    await step.run("persist-video-and-complete", async () => {
      const durationSecs = inputProps.durationInFrames / VIDEO_FPS;
      await persistVideoAndComplete(generationId, renderResult, durationSecs);
    });

    return {
      ok: true as const,
      generationId,
      videoUrl: renderResult.outputUrl,
    };
  },
);
