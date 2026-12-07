/**
 * Cast references, voice samples and first frames (R1a · A4).
 *
 * `planAssets` turns a plan into what this run must make, and the plan the
 * beats will use:
 * - Cast references, made once per character and kept on the plan (and in
 *   studio_cast) for later runs and episodes. Two single views, as
 *   Seedance's guide asks (provider-apis.md §8):
 *   - headshot: from the user's photo with Nano Banana 2 Edit, or from the
 *     look with FLUX.2 Pro (Nano Banana 2 on Atlas only edits)
 *   - full body: Nano Banana 2 Edit from the headshot, so the face matches
 * - Voice samples (voice lock (a)): a few seconds of the character's own
 *   lines in their ElevenLabs voice, given to the video model as an audio
 *   reference.
 * - Per beat, how faces stay the same:
 *   - "refs": the beat's cast references go in with the prompt (Seedance, MAGI-2)
 *   - "frame": a first frame drawn from them with FLUX.2 Pro Edit, or
 *     FLUX.2 Pro when nobody from the cast is in it (always for Pruna, Good)
 *   - "text": no one from the cast is in the beat
 *
 * After the assets ran, `planAssets` is called again with what really
 * exists, so a failed image or sample only drops that reference: the beat
 * falls back to fewer references or to text, and fails only when its model
 * has nothing left to start from (Pruna without a first frame).
 */
import { cutoutReady, generationAspect, IMAGE_ROLES, VIDEO_MODELS } from "@/lib/providers/catalog";
import type { ImageRequest } from "@/lib/providers/types";
import { speechSeconds } from "./brief";
import { mediaUrl } from "./media";
import { tierModel, type Consistency, type EpisodePlan, type PlanBeat, type PlanCast, type VoiceLock } from "./plan";
import { castPortraitPrompts, composeVideoPrompt, firstFramePrompt } from "./prompting";

/** Most audio-reference seconds a clip takes, all samples together (provider-apis.md §1.3). */
const AUDIO_REF_SECONDS: Record<string, number> = { "seedance-2.0-fast": 15 };
const DEFAULT_AUDIO_REF_SECONDS = 30;
/** Most characters given as references in one clip (2 images each). */
const MAX_REF_CAST = 4;

export type ImageAsset = {
  kind: "image";
  /** Unique in the run: cast-<id>-headshot, cast-<id>-fullbody, frame-<beatId>, still-<beatId>, cutout-<beatId>. */
  name: string;
  key: string;
  request: ImageRequest;
  /** Names of assets this one is made from (the full body needs the headshot). */
  after: string[];
  castId?: string;
  beatId?: string;
};

export type VoiceSampleAsset = {
  kind: "voice_sample";
  name: string;
  key: string;
  castId: string;
  voiceId: string;
  text: string;
  language: string;
};

export type Asset = ImageAsset | VoiceSampleAsset;

export type AssetContext = {
  userId: string;
  episodeId: string;
  runId: string;
  mediaBaseUrl: string;
  /** Parallax cut-outs may run (mock mode, or the owner confirmed the model, D4). */
  cutout?: boolean;
};

export type AssetPlan = { plan: EpisodePlan; assets: Asset[]; voiceLock: VoiceLock; consistency: Consistency };

export function assetSettings(plan: EpisodePlan): { voiceLock: VoiceLock; consistency: Consistency } {
  const spec = VIDEO_MODELS[tierModel(plan).id];
  const refsMode = spec.modes.includes("refs") && spec.modes.includes("text");
  return {
    consistency: plan.consistency ?? (refsMode ? "refs" : "frame"),
    voiceLock: plan.voiceLock ?? (spec.refs.audios > 0 ? "reference" : "off"),
  };
}

const castDir = (ctx: AssetContext) => `studio/${ctx.userId}/episodes/${ctx.episodeId}/cast`;
const headshotOf = (c: PlanCast) => c.refs?.headshot ?? c.sheetKey;

/** A few seconds of the character's own lines (2–30 s is what Seedance takes; we aim for 5–8 s). */
export function sampleText(plan: EpisodePlan, castId: string): string {
  const lines = plan.beats.flatMap((b) => b.dialogue.filter((l) => l.speaker === castId).map((l) => l.text.trim())).filter(Boolean);
  if (!lines.length) return "";
  const out: string[] = [];
  let words = 0;
  for (let i = 0; words < 14 && i < lines.length * 3; i++) {
    const line = lines[i % lines.length];
    out.push(line);
    words += line.split(/\s+/).length;
  }
  return out.join(" ").split(/\s+/).slice(0, 40).join(" ");
}

/**
 * Images that cost the user credits (R2a · A5, D18): an animated still's
 * picture, and its cut-out once the cut-out model is confirmed (the mock
 * cut-out runs free). Cast references and first frames stay in the assembly
 * overhead, as before.
 */
export function billedAsset(asset: Asset): asset is ImageAsset {
  return asset.kind === "image" && (asset.name.startsWith("still-") || (asset.name.startsWith("cutout-") && cutoutReady()));
}

/** Every R2 key the plan's cast and beats point at. */
export function planKeys(plan: EpisodePlan): string[] {
  return [
    ...plan.cast.flatMap((c) => [c.refs?.photo, c.refs?.headshot, c.refs?.fullBody, c.sheetKey, c.voiceSample]),
    ...plan.beats.flatMap((b) => [b.refs?.firstFrame, b.refs?.lastFrame, b.refs?.cutout, b.stock?.key, ...(b.refs?.images ?? []), ...(b.refs?.audios ?? [])]),
  ].filter((k): k is string => Boolean(k));
}

/**
 * What this run makes, and the plan the beats use.
 * - `have`: keys that exist (after the assets ran); undefined = plan as if
 *   every asset succeeds.
 * - `keep`: beats already rendered (ready shots); they get no new assets and
 *   keep their plan.
 */
export function planAssets(input: EpisodePlan, ctx: AssetContext, have?: Set<string>, keep: Set<string> = new Set()): AssetPlan {
  const model = tierModel(input);
  const spec = VIDEO_MODELS[model.id];
  const { voiceLock, consistency } = assetSettings(input);
  const exists = (key: string | undefined): key is string => Boolean(key) && (!have || have.has(key!));
  const assets: Asset[] = [];
  const url = (key: string) => mediaUrl(ctx.mediaBaseUrl, key);

  // Characters seen in AI clips or stills still to make need references.
  const onScreen = new Set(input.beats.filter((b) => (b.source === "ai_video" && !keep.has(b.id)) || (b.source === "still" && !b.refs?.firstFrame)).flatMap((b) => b.castIds));
  const speakers = new Set(input.beats.flatMap((b) => b.dialogue.map((l) => l.speaker)));
  const cast: PlanCast[] = input.cast.map((c) => {
    if (!onScreen.has(c.id) || !c.look.trim()) return c;
    const refs = { ...(c.refs ?? {}) };
    if (!refs.headshot && c.sheetKey) refs.headshot = c.sheetKey;
    const prompts = castPortraitPrompts(input, c, Boolean(refs.photo));
    const made: string[] = [];
    if (!refs.headshot) {
      const key = `${castDir(ctx)}/${c.id}-headshot.png`;
      const name = `cast-${c.id}-headshot`;
      if (!have) {
        assets.push({
          kind: "image",
          name,
          key,
          castId: c.id,
          after: [],
          request: refs.photo
            ? { kind: "image", model: IMAGE_ROLES.castSheet, prompt: prompts.headshot, aspect: "3:4", images: [url(refs.photo)], seedKey: name }
            : { kind: "image", model: IMAGE_ROLES.castText, prompt: prompts.headshot, aspect: "3:4", seedKey: name },
        });
      }
      refs.headshot = key;
      made.push(name);
    }
    if (!refs.fullBody) {
      const key = `${castDir(ctx)}/${c.id}-fullbody.png`;
      const name = `cast-${c.id}-fullbody`;
      if (!have) {
        // Always from the headshot (or the photo), so the face is the same.
        const from = refs.photo ?? refs.headshot;
        assets.push({
          kind: "image",
          name,
          key,
          castId: c.id,
          after: made.slice(),
          request: { kind: "image", model: IMAGE_ROLES.castSheet, prompt: castPortraitPrompts(input, c, true).fullBody, aspect: "9:16", images: [url(from!)], seedKey: name },
        });
      }
      refs.fullBody = key;
    }
    // Keys from this run that failed are dropped.
    const kept = Object.fromEntries(Object.entries(refs).filter(([k, v]) => k === "photo" || exists(v))) as PlanCast["refs"];
    const { sheetKey: _old, ...rest } = c;
    void _old;
    let next: PlanCast = { ...rest, refs: kept };
    if (voiceLock === "reference" && consistency === "refs" && speakers.has(c.id) && c.voiceId && spec.refs.audios > 0) {
      // The sample belongs to the voice: a new voice gets a new sample. A saved character's library sample (…/voice-<id>-<run>.mp3) is reused.
      const ownSample = c.voiceSample?.includes(`-voice-${c.voiceId}.`) || (c.savedId && c.voiceSample?.includes(`/characters/${c.savedId}/voice-${c.voiceId}-`));
      const key = ownSample ? c.voiceSample! : `${castDir(ctx)}/${c.id}-voice-${c.voiceId}.mp3`;
      const text = sampleText(input, c.id);
      const planned = key === c.voiceSample;
      if (!planned && !have && text) assets.push({ kind: "voice_sample", name: `voice-${c.id}`, key, castId: c.id, voiceId: c.voiceId, text, language: input.language });
      if (have ? have.has(key) : planned || Boolean(text)) {
        next = { ...next, voiceSample: key, voiceSampleSeconds: (planned && c.voiceSampleSeconds) || speechSeconds(text, "dialogue") };
      } else {
        const { voiceSample: _v, voiceSampleSeconds: _s, ...noSample } = next;
        void _v;
        void _s;
        next = noSample;
      }
    }
    return next;
  });

  const plan: EpisodePlan = { ...input, cast, voiceLock, consistency };
  const castById = new Map(cast.map((c) => [c.id, c]));
  const frameShape = generationAspect(spec.aspects, plan.aspect);
  const audioBudget = AUDIO_REF_SECONDS[model.id] ?? DEFAULT_AUDIO_REF_SECONDS;
  const castAssetNames = (id: string) => assets.filter((a) => a.kind === "image" && a.castId === id).map((a) => a.name);

  /**
   * An animated still (R2a · A2): one image at the video's shape, drawn from
   * the cast's references when they are in it, else from text; for parallax,
   * the subject cut out of it. An image made in an earlier run is kept.
   */
  const planStill = (beat: PlanBeat): PlanBeat => {
    const dir = `studio/${ctx.userId}/episodes/${ctx.episodeId}/${beat.id}`;
    const withRefs = beat.castIds.map((id) => castById.get(id)).filter((c): c is PlanCast => Boolean(c && headshotOf(c))).slice(0, MAX_REF_CAST);
    const castImages = withRefs.flatMap((c) => [c.refs?.headshot, c.refs?.fullBody].filter((k): k is string => Boolean(k))).slice(0, 8);
    const imageCast = withRefs.flatMap((c) => [c.refs?.headshot, c.refs?.fullBody].filter(Boolean).map(() => c.id)).slice(0, 8);
    const earlier = beat.refs?.firstFrame;
    const image = earlier ?? `${dir}/still-${ctx.runId}.png`;
    const stillName = `still-${beat.id}`;
    if (!earlier && !have) {
      assets.push({
        kind: "image",
        name: stillName,
        key: image,
        beatId: beat.id,
        after: withRefs.flatMap((c) => castAssetNames(c.id)),
        request: castImages.length
          ? { kind: "image", model: IMAGE_ROLES.firstFrame, prompt: firstFramePrompt(plan, beat, imageCast, { still: true }), aspect: plan.aspect, images: castImages.map(url), ...(beat.sensitive ? { sensitive: true } : {}), seedKey: `${ctx.episodeId}:${stillName}` }
          : { kind: "image", model: IMAGE_ROLES.frameText, prompt: firstFramePrompt(plan, beat, [], { still: true }), aspect: plan.aspect, ...(beat.sensitive ? { sensitive: true } : {}), seedKey: `${ctx.episodeId}:${stillName}` },
      });
    }
    let cutout = beat.refs?.cutout;
    if (beat.motion === "parallax" && !cutout && ctx.cutout) {
      cutout = `${dir}/cutout-${ctx.runId}.png`;
      if (!have) {
        assets.push({
          kind: "image",
          name: `cutout-${beat.id}`,
          key: cutout,
          beatId: beat.id,
          after: earlier ? [] : [stillName],
          request: { kind: "image", model: IMAGE_ROLES.cutout, prompt: "Cut out the main subject in the foreground; make everything else transparent.", aspect: plan.aspect, images: [url(image)], seedKey: `${ctx.episodeId}:cutout-${beat.id}` },
        });
      }
    }
    const refs = { ...(exists(image) ? { firstFrame: image } : {}), ...(exists(cutout) ? { cutout } : {}) };
    const { refs: _old, ...rest } = beat;
    void _old;
    return Object.keys(refs).length ? { ...rest, refs } : rest;
  };

  const beats: PlanBeat[] = plan.beats.map((beat) => {
    if (beat.source === "still") return planStill(beat);
    if (beat.source !== "ai_video" || keep.has(beat.id)) return beat;
    const userFrame = beat.refs?.firstFrame && !beat.refs.firstFrame.includes("/frame-") ? beat.refs.firstFrame : undefined;
    const withRefs = beat.castIds
      .map((id) => castById.get(id))
      .filter((c): c is PlanCast => Boolean(c && headshotOf(c)))
      .slice(0, Math.min(MAX_REF_CAST, Math.floor(spec.refs.images / 2)));
    const castImages = withRefs.flatMap((c) => [c.refs?.headshot, c.refs?.fullBody].filter((k): k is string => Boolean(k)));
    // Images the user attached to this beat (not a cast reference) stay, after the cast's.
    const castKeys = new Set(cast.flatMap((c) => [c.refs?.headshot, c.refs?.fullBody, c.sheetKey]).filter(Boolean));
    const userImages = (beat.refs?.images ?? []).filter((k) => !castKeys.has(k) && !/\/cast\/[^/]+-(headshot|fullbody)\.png$/.test(k) && (!have || have.has(k)));
    const images = [...castImages, ...userImages].slice(0, spec.refs.images);
    let next: PlanBeat;
    if (userFrame && spec.modes.includes("frame")) {
      next = { ...beat, mode: "frame", refs: { firstFrame: userFrame } };
    } else if (consistency === "refs" && spec.modes.includes("refs") && images.length) {
      const audios: string[] = [];
      let used = 0;
      if (voiceLock === "reference") {
        for (const id of new Set(beat.dialogue.map((l) => l.speaker))) {
          const c = castById.get(id);
          const secs = c?.voiceSampleSeconds ?? 6;
          if (c?.voiceSample && audios.length < spec.refs.audios && used + secs <= audioBudget) {
            audios.push(c.voiceSample);
            used += secs;
          }
        }
      }
      next = { ...beat, mode: "refs", refs: { images, ...(audios.length ? { audios } : {}) } };
    } else if (spec.modes.includes("frame") && (consistency === "frame" || !spec.modes.includes("text"))) {
      const key = `studio/${ctx.userId}/episodes/${ctx.episodeId}/${beat.id}/frame-${ctx.runId}.png`;
      const name = `frame-${beat.id}`;
      const imageCast = withRefs.flatMap((c) => [c.refs?.headshot, c.refs?.fullBody].filter(Boolean).map(() => c.id));
      if (!have) {
        assets.push({
          kind: "image",
          name,
          key,
          beatId: beat.id,
          after: withRefs.flatMap((c) => castAssetNames(c.id)),
          request: castImages.length
            ? { kind: "image", model: IMAGE_ROLES.firstFrame, prompt: firstFramePrompt(plan, beat, imageCast), aspect: frameShape, images: castImages.slice(0, 8).map(url), ...(beat.sensitive ? { sensitive: true } : {}), seedKey: `${ctx.episodeId}:${name}` }
            : { kind: "image", model: IMAGE_ROLES.frameText, prompt: firstFramePrompt(plan, beat, []), aspect: frameShape, ...(beat.sensitive ? { sensitive: true } : {}), seedKey: `${ctx.episodeId}:${name}` },
        });
      }
      next = exists(key) ? { ...beat, mode: "frame", refs: { firstFrame: key } } : spec.modes.includes("text") ? { ...beat, mode: "text", refs: {} } : { ...beat, mode: "frame", refs: {} };
    } else {
      next = { ...beat, mode: "text", refs: {} };
    }
    return next;
  });
  const out: EpisodePlan = { ...plan, beats };
  // Prompts are rewritten with the references each beat really has.
  out.beats = out.beats.map((b) => {
    if (b.source !== "ai_video" || keep.has(b.id)) return b;
    if (b.shots?.length) return { ...b, prompt: composeVideoPrompt(model.id, out, b) };
    // A hand-written prompt: only drop reference tokens when no references are attached.
    return b.mode === "text" ? { ...b, prompt: b.prompt.replace(/\s*\{\{(image|video|audio):\d+\}\}/g, "") } : b;
  });
  return { plan: out, assets, voiceLock, consistency };
}
