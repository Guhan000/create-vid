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
import { isQualityV2Plan } from "./quality";
import type { AiFilmSettings } from "./settings";

/** Most anchors drawn per film (owner approved ~2-4 extra images). */
export const MAX_AI_FILM_ANCHORS = 4;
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
  if (!isQualityV2Plan(plan)) return [];
  const count = (match: (shot: AiFilmShot) => boolean) => plan.shots.filter(match).length;
  const recurring = <T>(items: T[], uses: (item: T) => number) => items
    .map((item) => ({ item, uses: uses(item) }))
    .filter((entry) => entry.uses >= 2)
    .sort((a, b) => b.uses - a.uses);

  const castAllowed = !settings.references.length && !settings.seriesFromId;
  const cast = castAllowed
    ? recurring(plan.cast ?? [], (member) => count((shot) => Boolean(shot.castNames?.includes(member.name)))).map(({ item, uses }) => ({
      kind: "cast" as const, id: item.name, uses, aspect: "16:9" as const, jobLabel: `ai-film-anchor-cast-${slug(item.name)}`,
      prompt: [
        `Character reference sheet of ${item.name}: ${item.look}.`,
        "Show the same character twice side by side: a front view and a three-quarter view, full figure, neutral pose.",
        "Plain light-grey studio background, even soft lighting, sharp detail on face, hair, clothing, colors and materials.",
        "No text, labels, captions, logos, extra characters or story action.",
      ].join(" "),
    }))
    : [];
  const locations = recurring(plan.locations ?? [], (place) => count((shot) => shot.locationId === place.id)).map(({ item, uses }) => ({
    kind: "location" as const, id: item.id, uses, aspect, jobLabel: `ai-film-anchor-location-${slug(item.id)}`,
    prompt: `Establishing view of ${item.description}. The whole space is visible at eye level with its layout, furniture, colors and light exactly as described. Nobody in the frame. No text, labels or logos.`,
  }));
  const props = recurring(plan.props ?? [], (prop) => count((shot) => Boolean(shot.propIds?.includes(prop.id)))).map(({ item, uses }) => ({
    kind: "prop" as const, id: item.id, uses, aspect: "1:1" as const, jobLabel: `ai-film-anchor-prop-${slug(item.id)}`,
    prompt: `Reference photo of ${item.description}. The whole object is centered and sharp on a plain neutral background with soft, even light. No people, no text, labels or logos.`,
  }));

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
