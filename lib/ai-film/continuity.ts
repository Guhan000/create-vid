/**
 * AI Film quality v2 (A5): visual continuity. Pure and Worker-safe, because
 * the Cloudflare workflow builds keyframe inputs with it.
 *
 * The 2026-11-15 churned films drifted every shot: the wedding photo, the
 * kitchen and the dispatcher's outfit all changed. For v2 plans:
 * - The planner writes a continuity bible: the cast's fixed looks, places and
 *   key objects, plus which of them each shot shows.
 * - At planning time, up to 4 reference images ("anchors") are drawn for what
 *   recurs: a cast sheet (only for films without the user's own references),
 *   a location plate, or an object image.
 * - Each keyframe gets the anchors for what's in its shot, plus the fixed looks in text.
 * Keyframes still run in parallel with the same step ids. Older plans never
 * reach this code.
 */
import type { AiFilmAnchor, AiFilmPlan, AiFilmShot } from "./plan-types";
import { isQualityV2Plan, isQualityV3Plan } from "./quality";
import type { AiFilmSettings } from "./settings";

/** Most anchors drawn per film (owner approved ~2-4 extra images). */
export const MAX_AI_FILM_ANCHORS = 4;
/** v3 (D2): every recurring character gets an anchor (no character cap), plus places and objects. */
export const MAX_V3_ANCHORS = 8;
/** Most reference images per keyframe (FLUX 2 accepts 8; fewer keep identity sharp). */
export const MAX_KEYFRAME_REFERENCES = 4;

export type AiFilmAnchorCandidate = {
  kind: AiFilmAnchor["kind"];
  id: string;
  prompt: string;
  aspect: "16:9" | "9:16" | "1:1";
  jobLabel: string;
  /** Shots that show it (more first). */
  uses: number;
};

const slug = (value: string) => value.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "x";

/**
 * What to draw for this film, at most 4. Only things that appear in two or
 * more shots, taken in turn (cast, place, object, cast, ...) so that one kind
 * can't use up the budget. Cast sheets only for films without the user's own
 * references and that aren't a next episode, because those already carry identity.
 */
export function aiFilmAnchorCandidates(plan: Pick<AiFilmPlan, "quality" | "shots" | "cast" | "locations" | "props">,
  settings: Pick<AiFilmSettings, "references" | "seriesFromId">, aspect: "16:9" | "9:16" | "1:1"): AiFilmAnchorCandidate[] {
  // v3 draws clean single-view cutouts and rich location plates (Pruna's
  // reference examples); v2 keeps its original prompts exactly.
  const v3 = isQualityV3Plan(plan);
  if (!isQualityV2Plan(plan) && !v3) return [];
  const count = (match: (shot: AiFilmShot) => boolean) => plan.shots.filter(match).length;
  const recurring = <T>(items: T[], uses: (item: T) => number) => items
    .map((item) => ({ item, uses: uses(item) }))
    .filter((entry) => entry.uses >= 2)
    .sort((a, b) => b.uses - a.uses);

  const castAllowed = !settings.references.length && !settings.seriesFromId;
  const cast = castAllowed
    ? recurring(plan.cast ?? [], (member) => count((shot) => Boolean(shot.castNames?.includes(member.name)))).map(({ item, uses }) => ({
      kind: "cast" as const, id: item.name, uses, aspect: v3 ? "9:16" as const : "16:9" as const, jobLabel: `ai-film-anchor-cast-${slug(item.name)}`,
      prompt: v3 ? [
        `Full-body reference photo of ${item.name}: ${item.look}.`,
        "One person only, standing front-facing in a natural relaxed pose, the whole body from head to shoes visible and centered.",
        "Plain light-grey seamless studio background, soft even light, sharp detail on face, hair, clothing, colors and materials.",
        "No other people, no text, labels or logos.",
      ].join(" ") : [
        `Character reference sheet of ${item.name}: ${item.look}.`,
        "Show the same character twice side by side: a front view and a three-quarter view, full figure, neutral pose.",
        "Plain light-grey studio background, even soft lighting, sharp detail on face, hair, clothing, colors and materials.",
        "No text, labels, captions, logos, extra characters or story action.",
      ].join(" "),
    }))
    : [];
  const locations = recurring(plan.locations ?? [], (place) => count((shot) => shot.locationId === place.id)).map(({ item, uses }) => ({
    kind: "location" as const, id: item.id, uses, aspect, jobLabel: `ai-film-anchor-location-${slug(item.id)}`,
    prompt: v3
      ? `Wide establishing view of ${item.description}. Rich, detailed and lived-in: layered foreground, midground and background, full set dressing, practical light sources and atmosphere exactly as described. Nobody in the frame. No text, labels or logos.`
      : `Establishing view of ${item.description}. The whole space is visible at eye level with its layout, furniture, colors and light exactly as described. Nobody in the frame. No text, labels or logos.`,
  }));
  const props = recurring(plan.props ?? [], (prop) => count((shot) => Boolean(shot.propIds?.includes(prop.id)))).map(({ item, uses }) => ({
    kind: "prop" as const, id: item.id, uses, aspect: "1:1" as const, jobLabel: `ai-film-anchor-prop-${slug(item.id)}`,
    prompt: v3
      ? `Studio reference photo of ${item.description}: the whole object, centered and sharp, on a plain light-grey seamless background, soft even light, true colors and materials. No people, no text, labels or logos.`
      : `Reference photo of ${item.description}. The whole object is centered and sharp on a plain neutral background with soft, even light. No people, no text, labels or logos.`,
  }));

  // v3 (D2): every recurring character first (never capped out by a place or
  // object), then places, then objects, up to 8 images.
  if (v3) return [...cast, ...locations, ...props].slice(0, MAX_V3_ANCHORS);
  const picked: AiFilmAnchorCandidate[] = [];
  for (let round = 0; picked.length < MAX_AI_FILM_ANCHORS; round += 1) {
    const row: Array<AiFilmAnchorCandidate | undefined> = [cast[round], locations[round], props[round]];
    const next = row.filter((item): item is AiFilmAnchorCandidate => Boolean(item));
    if (!next.length) break;
    for (const item of next) if (picked.length < MAX_AI_FILM_ANCHORS) picked.push(item);
  }
  return picked;
}

export type AiFilmKeyframeImage = { url: string; label: string };

/**
 * The reference images for a v2 keyframe, in order, with what each one is.
 * First the user's references in the shot, then the cast sheets, the
 * location plate and the object images for what the shot shows. Capped at
 * 4. Older plans and v2 plans with nothing to add return null, and the
 * original keyframe logic is used.
 */
export function aiFilmV2KeyframeImages(shot: AiFilmShot, plan: AiFilmPlan, settings: AiFilmSettings): AiFilmKeyframeImage[] | null {
  if (!isQualityV2Plan(plan)) return null;
  const anchors = plan.anchors ?? [];
  const anchorFor = (kind: AiFilmAnchor["kind"], id: string) => anchors.find((anchor) => anchor.kind === kind && anchor.id === id
    && anchor.imageUrl.startsWith("https://"));
  const images: AiFilmKeyframeImage[] = [];
  const add = (url: string | undefined, label: string) => {
    if (url && !images.some((image) => image.url === url)) images.push({ url, label });
  };
  for (const ref of settings.references.filter((item) => shot.refIds.includes(item.id))) {
    add(ref.url, `${ref.name || `the ${ref.role}`} (${ref.role})`);
  }
  for (const name of shot.castNames ?? []) add(anchorFor("cast", name)?.imageUrl, `${name}'s character sheet`);
  if (shot.locationId) {
    const place = plan.locations?.find((item) => item.id === shot.locationId);
    add(anchorFor("location", shot.locationId)?.imageUrl, `the ${place?.id ?? shot.locationId} location (same layout, furniture, colors and light)`);
  }
  for (const id of shot.propIds ?? []) add(anchorFor("prop", id)?.imageUrl, `the ${id} (exactly this object)`);
  const anchorAdded = images.length > settings.references.filter((item) => shot.refIds.includes(item.id)).length;
  return anchorAdded ? images.slice(0, MAX_KEYFRAME_REFERENCES) : null;
}

/** v2 keyframe text: the fixed looks of the cast, place and objects in this shot ("" when none). */
export function aiFilmV2ContinuityText(shot: AiFilmShot, plan: AiFilmPlan): string {
  if (!isQualityV2Plan(plan)) return "";
  const lines: string[] = [];
  const cast = (plan.cast ?? []).filter((member) => shot.castNames?.includes(member.name));
  if (cast.length) lines.push(`Exact looks, the same in every shot: ${cast.map((member) => `${member.name}: ${member.look}`).join("; ")}.`);
  const place = plan.locations?.find((item) => item.id === shot.locationId);
  if (place) lines.push(`Place, unchanged between shots: ${place.description}.`);
  const props = (plan.props ?? []).filter((prop) => shot.propIds?.includes(prop.id));
  if (props.length) lines.push(`Objects, unchanged between shots: ${props.map((prop) => prop.description).join("; ")}.`);
  return lines.join(" ");
}

// ---------- quality v3 (C2) ----------
/** Most reference images per v3 keyframe (identity stays sharp with few; D2 allows the chained shot + 3). */
export const MAX_V3_KEYFRAME_REFERENCES = 4;

/**
 * D2 keyframe chaining: a clip in the same place as the one before is made by
 * EDITING that clip's first frame, so the room, the light and the people
 * carry over. A clip in a new place takes the film's first frame only as a
 * style reference (its look, not its content).
 */
export type AiFilmKeyframeChain = { previousKeyframeUrl?: string | null; styleReferenceUrl?: string | null };

/** The chain for clip i, given the first frames already made for the clips before it (pure; tested). */
export function aiFilmKeyframeChain(shots: ReadonlyArray<Pick<AiFilmShot, "locationId">>, index: number,
  madeUrls: ReadonlyArray<string | null | undefined>): AiFilmKeyframeChain {
  if (index <= 0) return {};
  const previous = shots[index - 1];
  const current = shots[index];
  const samePlace = !current.locationId || !previous.locationId || current.locationId === previous.locationId;
  const previousUrl = madeUrls[index - 1];
  if (samePlace && previousUrl?.startsWith("https://")) return { previousKeyframeUrl: previousUrl };
  const first = madeUrls[0];
  return first?.startsWith("https://") ? { styleReferenceUrl: first } : {};
}

/**
 * The reference images for a v3 keyframe, in order, with what each one is:
 * - the user's references in the shot;
 * - the previous episode's cast frames (next episode, no references);
 * - the shot's cast cutouts, location plate and object images.
 * At most 3. Empty when there is nothing to use.
 */
export function aiFilmV3KeyframeImages(shot: AiFilmShot, plan: AiFilmPlan, settings: AiFilmSettings,
  chain: AiFilmKeyframeChain = {}): AiFilmKeyframeImage[] {
  if (!isQualityV3Plan(plan)) return [];
  const images: AiFilmKeyframeImage[] = [];
  const add = (url: string | undefined | null, label: string) => {
    if (url && url.startsWith("https://") && !images.some((image) => image.url === url)) images.push({ url, label });
  };
  // D2: the previous clip's first frame comes first: this frame is an edit of it.
  if (chain.previousKeyframeUrl) add(chain.previousKeyframeUrl, "the previous shot of this same scene (same place, light, people, faces, clothing and art style)");
  const anchorFor = (kind: AiFilmAnchor["kind"], id: string) => (plan.anchors ?? []).find((anchor) => anchor.kind === kind && anchor.id === id)?.imageUrl;
  const refs = settings.references.filter((ref) => shot.refIds.includes(ref.id));
  for (const ref of refs) add(ref.url, `${ref.name || `the ${ref.role}`} (${ref.role})`);
  if (!refs.length) {
    for (const url of (plan.series?.images ?? []).slice(0, 2)) add(url, "a returning character from the previous episode (same face, body, colors and clothing)");
  }
  for (const name of shot.castNames ?? []) add(anchorFor("cast", name), `${name} (full-body reference)`);
  // A chained frame already carries the place; a new place gets its plate and the film's look.
  if (!chain.previousKeyframeUrl && shot.locationId) add(anchorFor("location", shot.locationId), `the ${shot.locationId} location (same layout, set dressing, colors and light)`);
  if (!chain.previousKeyframeUrl && chain.styleReferenceUrl) add(chain.styleReferenceUrl, "the film's look: match its art style, color palette and lighting, not its content");
  for (const id of shot.propIds ?? []) add(anchorFor("prop", id), `the ${id} (exactly this object)`);
  return images.slice(0, MAX_V3_KEYFRAME_REFERENCES);
}
