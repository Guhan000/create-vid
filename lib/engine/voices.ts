/**
 * Voice casting (R1a · A4): picks an ElevenLabs voice for the narrator and
 * for each character who speaks, from the account's voice list (the R2
 * snapshot `assets/voice-previews/elevenlabs/catalog.json` the voice picker already
 * uses). Never a hard-coded voice id: the account decides what exists.
 *
 * The match reads the plan's own words (voice description, look, the
 * narration's pronoun and style): gender first, then age, accent and tone.
 * Characters get different voices while the list allows. Deterministic, so
 * a re-run picks the same voices; a voice already on the plan is kept.
 */
import type { EpisodePlan, PlanCast } from "./plan";

export const VOICE_CATALOG_KEY = "assets/voice-previews/elevenlabs/catalog.json";

export type VoiceOption = { voiceId: string; name: string; description: string; labels: Record<string, string> };

type Want = { gender?: "female" | "male"; age?: "young" | "middle_aged" | "old"; accent?: string; words: string[]; narrator: boolean };

/** Reads the catalog snapshot ({version: 1, voices: [...]}); bad entries are skipped. */
export function parseVoiceList(raw: unknown): VoiceOption[] {
  const list = raw && typeof raw === "object" && Array.isArray((raw as { voices?: unknown }).voices) ? (raw as { voices: unknown[] }).voices : [];
  return list.flatMap((v) => {
    if (!v || typeof v !== "object") return [];
    const o = v as Record<string, unknown>;
    if (typeof o.voiceId !== "string" || !o.voiceId.trim()) return [];
    const labels = o.labels && typeof o.labels === "object" ? Object.fromEntries(Object.entries(o.labels as Record<string, unknown>).filter((e): e is [string, string] => typeof e[1] === "string").map(([k, val]) => [k.toLowerCase(), val.toLowerCase()])) : {};
    return [{ voiceId: o.voiceId.trim(), name: typeof o.name === "string" ? o.name : o.voiceId, description: typeof o.description === "string" ? o.description.toLowerCase() : "", labels }];
  });
}

const FEMALE = /\b(woman|women|girl|girls|female|she|her|hers|lady|mother|mom|mum|grandmother|grandma|queen|wife|sister|daughter|aunt|actress|princess|waitress|feminine)\b/g;
const MALE = /\b(man|men|boy|boys|male|he|him|his|guy|father|dad|grandfather|grandpa|king|husband|brother|son|uncle|actor|prince|waiter|masculine)\b/g;
const ACCENTS = ["american", "british", "english", "australian", "irish", "scottish", "indian", "african", "nigerian", "south african", "canadian", "french", "german", "italian", "spanish", "latin", "mexican", "russian", "japanese", "korean", "chinese", "arabic", "swedish", "transatlantic"];
const TONES = ["warm", "deep", "calm", "soft", "raspy", "gravelly", "husky", "bright", "energetic", "excited", "confident", "authoritative", "gentle", "smooth", "whispery", "crisp", "playful", "serious", "dramatic", "friendly", "mature", "intense", "breathy", "booming", "low", "high", "sweet", "cheerful", "sad", "angry", "nervous", "seductive", "narrative", "storyteller", "documentary"];

/**
 * What a description asks of a voice. The narration's pronoun is NOT used:
 * "narrate it as she" names who the story is about, not the narrator.
 */
export function wantFrom(text: string, narrator = false): Want {
  const t = ` ${text.toLowerCase()} `;
  const f = (t.match(FEMALE) ?? []).length;
  const m = (t.match(MALE) ?? []).length;
  const gender = f > m ? "female" : m > f ? "male" : undefined;
  const age = /\b(old|elderly|aged|grand(mother|father|ma|pa)|in (her|his|their) (6|7|8|9)0s|senior|ancient)\b/.test(t)
    ? "old"
    : /\b(child|kid|little|teen|teenage|young|youthful|(late )?(1|2)0s|student|boy|girl)\b/.test(t)
      ? "young"
      : /\b(middle[- ]aged|(3|4|5)0s|mature)\b/.test(t)
        ? "middle_aged"
        : undefined;
  const accent = ACCENTS.find((a) => t.includes(a));
  return { gender, age, ...(accent ? { accent } : {}), words: TONES.filter((w) => t.includes(` ${w}`)), narrator };
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function score(v: VoiceOption, want: Want, used: Set<string>): number {
  const g = v.labels.gender ?? "";
  const age = (v.labels.age ?? "").replace(/\s+/g, "_");
  const text = `${Object.values(v.labels).join(" ")} ${v.description}`;
  let s = 0;
  if (want.gender) s += g === want.gender ? 10 : g && g !== "neutral" ? -20 : 0;
  if (want.age && age) s += age === want.age ? 4 : -1;
  if (want.accent) s += text.includes(want.accent) ? 3 : 0;
  if (want.narrator && /narrat|storytell|documentary|audiobook/.test(text)) s += 3;
  if (!want.narrator && /conversational|character|social|animation/.test(text)) s += 1;
  s += want.words.filter((w) => text.includes(w)).length;
  if (used.has(v.voiceId)) s -= 8;
  return s;
}

export function pickVoice(voices: VoiceOption[], want: Want, used: Set<string>, salt: string): VoiceOption | null {
  let best: VoiceOption | null = null;
  let bestScore = -Infinity;
  let bestTie = 0;
  for (const v of voices) {
    const s = score(v, want, used);
    const tie = hash(`${salt}:${v.voiceId}`);
    if (s > bestScore || (s === bestScore && tie > bestTie)) [best, bestScore, bestTie] = [v, s, tie];
  }
  return best;
}

/** Cast members who speak a line somewhere in the plan. */
export function speakingCast(plan: EpisodePlan): PlanCast[] {
  const ids = new Set(plan.beats.flatMap((b) => b.dialogue.map((l) => l.speaker)));
  return plan.cast.filter((c) => ids.has(c.id));
}

/**
 * The plan with voiceId set on every speaking character and the narrator.
 * Voices already chosen are kept. With no voices, the plan is unchanged.
 */
export function castVoices(plan: EpisodePlan, voices: VoiceOption[]): EpisodePlan {
  if (!voices.length) return plan;
  const known = new Set(voices.map((v) => v.voiceId));
  const used = new Set<string>(plan.cast.map((c) => c.voiceId).filter((id): id is string => Boolean(id && known.has(id))));
  const speakers = new Set(speakingCast(plan).map((c) => c.id));
  const n = plan.narration;
  const narratorCast = n?.voice === "narrator" && n.castId ? n.castId : undefined;
  const cast = plan.cast.map((c) => {
    if (c.voiceId && known.has(c.voiceId)) return c;
    if (!speakers.has(c.id) && c.id !== narratorCast) return c;
    const v = pickVoice(voices, wantFrom(`${c.voice ?? ""} ${c.look} ${c.name}`, c.id === narratorCast), used, `${plan.title}:${c.id}`);
    if (!v) return c;
    used.add(v.voiceId);
    return { ...c, voiceId: v.voiceId };
  });
  let narration = n;
  if (n?.voice === "narrator" && !(n.voiceId && known.has(n.voiceId))) {
    const own = narratorCast ? cast.find((c) => c.id === narratorCast)?.voiceId : undefined;
    const v = own ? null : pickVoice(voices, wantFrom(n.voiceStyle ?? "", true), used, `${plan.title}:narrator`);
    const id = own ?? v?.voiceId;
    if (id) narration = { ...n, voiceId: id };
  }
  return { ...plan, cast, ...(narration ? { narration } : {}) };
}
