/**
 * A saved character's job (R3 · C2, D11): a headshot and a full-body image
 * (from the user's photos, or from the described look), and a short sample
 * of the chosen voice. Pure: what to make and what it costs. The engine
 * runs it (character-job.ts); the app shows the same price first.
 */
import { AUDIO_USD } from "@/lib/audio/elevenlabs";
import { IMAGE_ROLES } from "@/lib/providers/catalog";
import type { Asset, ImageAsset, VoiceSampleAsset } from "./assets";
import { creditsForRequest, creditsForUsd } from "./credits";
import { mediaUrl } from "./media";
import { castPortraitPrompts } from "./prompting";
import type { EpisodePlan, PlanCast } from "./plan";

/** The art style of a library character's pictures. A video restyles them to its own look. */
export const CHARACTER_STYLE = "photoreal cinematic";

export type CharacterSpec = { id: string; name: string; look: string; voiceId: string | null; photoKeys: string[] };
export type CharacterRemake = { images: boolean; voice: boolean };
export type CharacterContext = { userId: string; runId: string; mediaBaseUrl: string };

/** What the voice sample says: a few seconds in the character's own voice. */
export const sampleLine = (name: string) => `Hi, I'm ${name}. This is how I sound when I tell you a story, and this is how I sound when something exciting happens!`;

export const characterDir = (userId: string, castId: string) => `studio/${userId}/characters/${castId}`;

export function characterAssets(c: CharacterSpec, ctx: CharacterContext, remake: CharacterRemake = { images: true, voice: true }): Asset[] {
  const dir = characterDir(ctx.userId, c.id);
  const cast: PlanCast = { id: c.id, name: c.name, look: c.look || "the person in the photo" };
  const style = { look: CHARACTER_STYLE } as Pick<EpisodePlan, "look"> as EpisodePlan;
  const photo = c.photoKeys[0];
  const assets: Asset[] = [];
  if (remake.images) {
    const prompts = castPortraitPrompts(style, cast, Boolean(photo));
    const headshot: ImageAsset = {
      kind: "image",
      name: "headshot",
      key: `${dir}/headshot-${ctx.runId}.png`,
      after: [],
      castId: c.id,
      request: photo
        ? { kind: "image", model: IMAGE_ROLES.castSheet, prompt: prompts.headshot, aspect: "3:4", images: c.photoKeys.slice(0, 4).map((k) => mediaUrl(ctx.mediaBaseUrl, k)), seedKey: `${c.id}:headshot` }
        : { kind: "image", model: IMAGE_ROLES.castText, prompt: prompts.headshot, aspect: "3:4", seedKey: `${c.id}:headshot` },
    };
    const fullBody: ImageAsset = {
      kind: "image",
      name: "fullbody",
      key: `${dir}/fullbody-${ctx.runId}.png`,
      // From the photo when there is one, else from the headshot, so the face stays the same.
      after: photo ? [] : ["headshot"],
      castId: c.id,
      request: { kind: "image", model: IMAGE_ROLES.castSheet, prompt: castPortraitPrompts(style, cast, true).fullBody, aspect: "9:16", images: [mediaUrl(ctx.mediaBaseUrl, photo ?? headshot.key)], seedKey: `${c.id}:fullbody` },
    };
    assets.push(headshot, fullBody);
  }
  if (remake.voice && c.voiceId) {
    const sample: VoiceSampleAsset = { kind: "voice_sample", name: "voice", key: `${dir}/voice-${c.voiceId}-${ctx.runId}.mp3`, castId: c.id, voiceId: c.voiceId, text: sampleLine(c.name), language: "en" };
    assets.push(sample);
  }
  return assets;
}

const voiceCredits = (text: string) => creditsForUsd((text.length / 1000) * AUDIO_USD.speechPer1kChars);

/** Credits the job holds: each image at the image model's price, the sample at ElevenLabs' (the same formula as everything else). */
export function characterCredits(assets: Asset[]): number {
  return assets.reduce((sum, a) => sum + (a.kind === "image" ? creditsForRequest(a.request) : voiceCredits(a.text)), 0);
}

/** The price shown on the form before the user makes a character. */
export function characterPrice(opts: { photos: boolean; voice: boolean; name?: string }): number {
  const spec: CharacterSpec = { id: "price", name: opts.name || "Character", look: "price", voiceId: opts.voice ? "price-voice" : null, photoKeys: opts.photos ? ["studio/price/uploads/photo.png"] : [] };
  return characterCredits(characterAssets(spec, { userId: "price", runId: "price", mediaBaseUrl: "https://media.invalid" }));
}
