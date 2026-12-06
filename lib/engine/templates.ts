/**
 * Motion-graphics templates (R2a · A1): a fixed library drawn by Remotion
 * (remotion/studio/templates/). The planner only fills in words, numbers and
 * colors; it never writes code (D2).
 *
 * `checkTemplate` is the one way in: it checks a beat's `template` against
 * the catalog (text lengths, item counts, numbers). Anything unknown or out
 * of range is refused with a reason, and parseEpisodePlan turns that beat
 * into a title card with a plan note, so a bad template never fails a video.
 *
 * No imports on purpose: Remotion imports this file by relative path and
 * can't resolve "@/..." paths.
 */

export type TemplateId = "title" | "kinetic" | "list" | "stat" | "bar_chart" | "versus" | "quote" | "chat" | "counter" | "timeline";
export type TemplateTheme = "dark" | "light" | "bold";

/** The strong colors a "bold" video may use (one per video). */
export const BOLD_COLORS = {
  red: "#E5484D",
  blue: "#3E63DD",
  green: "#2F9E6A",
  purple: "#8E4EC6",
  orange: "#F76B15",
  pink: "#D6409F",
  teal: "#12A594",
} as const;
export type BoldColor = keyof typeof BOLD_COLORS;
export const TEMPLATE_THEMES: TemplateTheme[] = ["dark", "light", "bold"];

export type TitleProps = { text: string; kicker?: string };
/** `words` are filled in by the EDL from the narration (seconds from the card's start). */
export type KineticProps = { text: string };
export type ListProps = { title?: string; items: string[]; countdown?: boolean };
export type StatProps = { value: number; decimals?: number; prefix?: string; suffix?: string; label: string };
export type BarChartProps = { title?: string; unit?: string; bars: { label: string; value: number }[] };
export type VersusSide = { label: string; points: string[] };
export type VersusProps = { title?: string; left: VersusSide; right: VersusSide };
export type QuoteProps = { text: string; author?: string };
export type ChatProps = { name?: string; messages: { text: string; mine: boolean }[] };
export type CounterPanel = { label: string; value: number; prefix?: string; suffix?: string };
export type CounterProps = { panels: CounterPanel[]; caption?: string };
export type TimelineProps = { title?: string; steps: { label: string; text: string }[] };

export type TemplatePropsById = {
  title: TitleProps;
  kinetic: KineticProps;
  list: ListProps;
  stat: StatProps;
  bar_chart: BarChartProps;
  versus: VersusProps;
  quote: QuoteProps;
  chat: ChatProps;
  counter: CounterProps;
  timeline: TimelineProps;
};

export type PlanTemplate = { [K in TemplateId]: { id: K; theme?: TemplateTheme; props: TemplatePropsById[K] } }[TemplateId];

export type TemplateSpec = {
  id: TemplateId;
  label: string;
  /** One line for the planner's catalog and the Make page. */
  use: string;
  /** The props, written the way the planner reads them. */
  shape: string;
  minSeconds: number;
  maxSeconds: number;
  /** Studio formats that reach for it first ("*" = any). */
  formats: string[];
  /** Fields the Make page lets people edit as text. */
  textFields: string[];
};

export const TEMPLATES: Record<TemplateId, TemplateSpec> = {
  title: { id: "title", label: "Title card", use: "a short title, chapter or time jump", shape: '{ text ≤80, kicker? ≤40 }', minSeconds: 1.5, maxSeconds: 6, formats: ["*"], textFields: ["text", "kicker"] },
  kinetic: { id: "kinetic", label: "Kinetic text", use: "the narration's key line, word by word in time with the voice", shape: "{ text ≤240 }", minSeconds: 2, maxSeconds: 12, formats: ["explainer", "motion", "narrated"], textFields: ["text"] },
  list: { id: "list", label: "List / top N", use: "2-7 items, numbered; countdown for a top N", shape: "{ title? ≤60, items: 2-7 × ≤60, countdown? }", minSeconds: 3, maxSeconds: 15, formats: ["explainer", "motion", "narrated"], textFields: ["title", "items"] },
  stat: { id: "stat", label: "Big number", use: "one number that counts up, with what it means", shape: "{ value number, decimals? 0-2, prefix? ≤4, suffix? ≤12, label ≤80 }", minSeconds: 2, maxSeconds: 8, formats: ["explainer", "motion", "narrated"], textFields: ["prefix", "suffix", "label"] },
  bar_chart: { id: "bar_chart", label: "Bar chart", use: "2-6 numbers compared as bars", shape: "{ title? ≤60, unit? ≤8, bars: 2-6 × { label ≤24, value ≥0 } }", minSeconds: 3, maxSeconds: 10, formats: ["explainer", "motion"], textFields: ["title", "unit"] },
  versus: { id: "versus", label: "A vs B", use: "two things side by side, up to 4 points each", shape: "{ title? ≤60, left: { label ≤24, points: 0-4 × ≤40 }, right: same }", minSeconds: 3, maxSeconds: 12, formats: ["explainer", "motion"], textFields: ["title"] },
  quote: { id: "quote", label: "Quote card", use: "a line someone said, with who said it", shape: "{ text ≤200, author? ≤50 }", minSeconds: 2.5, maxSeconds: 10, formats: ["explainer", "motion", "narrated"], textFields: ["text", "author"] },
  chat: { id: "chat", label: "Phone chat", use: "a text conversation on a phone screen", shape: "{ name? ≤30, messages: 1-8 × { text ≤140, mine } }", minSeconds: 3, maxSeconds: 15, formats: ["*"], textFields: ["name"] },
  counter: { id: "counter", label: "Split-screen counter", use: "one or two numbers rising on a split screen", shape: "{ panels: 1-2 × { label ≤40, value number, prefix? ≤4, suffix? ≤12 }, caption? ≤80 }", minSeconds: 2, maxSeconds: 12, formats: ["motion"], textFields: ["caption"] },
  timeline: { id: "timeline", label: "Timeline / steps", use: "2-6 steps or dates in order", shape: "{ title? ≤60, steps: 2-6 × { label ≤20, text ≤60 } }", minSeconds: 3, maxSeconds: 15, formats: ["explainer", "motion"], textFields: ["title"] },
};

export const TEMPLATE_IDS = Object.keys(TEMPLATES) as TemplateId[];

/** Sample props: Remotion Studio previews and tests. */
export const TEMPLATE_SAMPLES: { [K in TemplateId]: TemplatePropsById[K] } = {
  title: { text: "Three days later", kicker: "Chapter 2" },
  kinetic: { text: "Most people quit right before it starts to work." },
  list: { title: "Top 5 habits of early risers", items: ["Lights out by ten", "Phone stays in the kitchen", "Water before coffee", "Ten minutes outside", "One hard task first"], countdown: true },
  stat: { value: 2.5, decimals: 1, suffix: "million", label: "people quit their jobs last month" },
  bar_chart: { title: "Hours of screen time a day", unit: "h", bars: [{ label: "Teens", value: 8.6 }, { label: "Adults", value: 6.9 }, { label: "Seniors", value: 4.1 }] },
  versus: { title: "Renting vs buying", left: { label: "Renting", points: ["Move any time", "No repairs", "No equity"] }, right: { label: "Buying", points: ["Builds equity", "Big down payment", "You fix it"] } },
  quote: { text: "The best time to plant a tree was 20 years ago. The second best time is now.", author: "Proverb" },
  chat: { name: "Jake", messages: [{ text: "where are you??", mine: false }, { text: "on my way", mine: true }, { text: "you said that an hour ago", mine: false }] },
  counter: { panels: [{ label: "Day", value: 1 }, { label: "Day", value: 365 }], caption: "Same person. Different habits." },
  timeline: { title: "How a habit sticks", steps: [{ label: "Week 1", text: "It feels forced" }, { label: "Week 3", text: "You miss it when you skip" }, { label: "Week 8", text: "It runs on autopilot" }] },
};

// ----------------------------------------------------------------- checking
type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

class Bad extends Error {}

const words = (v: unknown, field: string, max: number, required = true): string | undefined => {
  if (v === undefined || v === null || (typeof v === "string" && !v.trim() && !required)) {
    if (required) throw new Bad(`${field} is missing`);
    return undefined;
  }
  if (typeof v !== "string") throw new Bad(`${field} must be text`);
  const t = v.replace(/\s+/g, " ").trim();
  if (!t) {
    if (required) throw new Bad(`${field} is empty`);
    return undefined;
  }
  if (t.length > max) throw new Bad(`${field} is longer than ${max} characters`);
  return t;
};
const number = (v: unknown, field: string, min: number, max: number): number => {
  const n = typeof v === "string" && v.trim() ? Number(v.replace(/,/g, "")) : v;
  if (typeof n !== "number" || !Number.isFinite(n) || n < min || n > max) throw new Bad(`${field} must be a number from ${min} to ${max}`);
  return n;
};
const listOf = <T>(v: unknown, field: string, min: number, max: number, each: (x: unknown, i: number) => T): T[] => {
  if (!Array.isArray(v)) throw new Bad(`${field} must be a list`);
  if (v.length < min || v.length > max) throw new Bad(`${field} needs ${min === max ? min : `${min}-${max}`} items`);
  return v.map(each);
};
const opt = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;
const BIG = 1e12;

const CHECKS: { [K in TemplateId]: (p: Obj) => TemplatePropsById[K] } = {
  title: (p) => opt({ text: words(p.text, "text", 80)!, kicker: words(p.kicker, "kicker", 40, false) }),
  kinetic: (p) => ({ text: words(p.text, "text", 240)! }),
  list: (p) => opt({
    title: words(p.title, "title", 60, false),
    items: listOf(p.items, "items", 2, 7, (x, i) => words(x, `items[${i}]`, 60)!),
    countdown: p.countdown === true ? true : undefined,
  }),
  stat: (p) => opt({
    value: number(p.value, "value", -BIG, BIG),
    decimals: p.decimals === undefined ? undefined : Math.round(number(p.decimals, "decimals", 0, 2)),
    prefix: words(p.prefix, "prefix", 4, false),
    suffix: words(p.suffix, "suffix", 12, false),
    label: words(p.label, "label", 80)!,
  }),
  bar_chart: (p) => opt({
    title: words(p.title, "title", 60, false),
    unit: words(p.unit, "unit", 8, false),
    bars: listOf(p.bars, "bars", 2, 6, (x, i) => {
      if (!isObj(x)) throw new Bad(`bars[${i}] must be an object`);
      return { label: words(x.label, `bars[${i}].label`, 24)!, value: number(x.value, `bars[${i}].value`, 0, BIG) };
    }),
  }),
  versus: (p) => {
    const side = (v: unknown, field: string): VersusSide => {
      if (!isObj(v)) throw new Bad(`${field} must be an object`);
      return { label: words(v.label, `${field}.label`, 24)!, points: v.points === undefined ? [] : listOf(v.points, `${field}.points`, 0, 4, (x, i) => words(x, `${field}.points[${i}]`, 40)!) };
    };
    return opt({ title: words(p.title, "title", 60, false), left: side(p.left, "left"), right: side(p.right, "right") });
  },
  quote: (p) => opt({ text: words(p.text, "text", 200)!, author: words(p.author, "author", 50, false) }),
  chat: (p) => opt({
    name: words(p.name, "name", 30, false),
    messages: listOf(p.messages, "messages", 1, 8, (x, i) => {
      if (!isObj(x)) throw new Bad(`messages[${i}] must be an object`);
      return { text: words(x.text, `messages[${i}].text`, 140)!, mine: x.mine === true };
    }),
  }),
  counter: (p) => opt({
    panels: listOf(p.panels, "panels", 1, 2, (x, i) => {
      if (!isObj(x)) throw new Bad(`panels[${i}] must be an object`);
      return opt({ label: words(x.label, `panels[${i}].label`, 40)!, value: number(x.value, `panels[${i}].value`, -BIG, BIG), prefix: words(x.prefix, `panels[${i}].prefix`, 4, false), suffix: words(x.suffix, `panels[${i}].suffix`, 12, false) });
    }),
    caption: words(p.caption, "caption", 80, false),
  }),
  timeline: (p) => opt({
    title: words(p.title, "title", 60, false),
    steps: listOf(p.steps, "steps", 2, 6, (x, i) => {
      if (!isObj(x)) throw new Bad(`steps[${i}] must be an object`);
      return { label: words(x.label, `steps[${i}].label`, 20)!, text: words(x.text, `steps[${i}].text`, 60)! };
    }),
  }),
};

export type TemplateCheck = { ok: true; template: PlanTemplate } | { ok: false; reason: string };

/** Checks a beat's template against the catalog. Pure; tested. */
export function checkTemplate(raw: unknown): TemplateCheck {
  if (!isObj(raw)) return { ok: false, reason: "the graphic has no settings" };
  const id = raw.id as TemplateId;
  if (typeof id !== "string" || !(id in TEMPLATES)) return { ok: false, reason: `there is no "${String(raw.id).slice(0, 30)}" graphic` };
  if (!isObj(raw.props)) return { ok: false, reason: `the ${TEMPLATES[id].label.toLowerCase()} has no words or numbers` };
  try {
    const props = (CHECKS[id] as (p: Obj) => object)(raw.props);
    const theme = TEMPLATE_THEMES.includes(raw.theme as TemplateTheme) ? (raw.theme as TemplateTheme) : undefined;
    return { ok: true, template: { id, ...(theme ? { theme } : {}), props } as PlanTemplate };
  } catch (err) {
    if (err instanceof Bad) return { ok: false, reason: `${TEMPLATES[id].label}: ${err.message}` };
    throw err;
  }
}

/** The first words a template shows (the fallback title card and the Make page's one line). */
export function templateHeadline(t: PlanTemplate): string {
  switch (t.id) {
    case "title":
    case "kinetic":
    case "quote":
      return t.props.text;
    case "list":
    case "bar_chart":
    case "timeline":
      return t.props.title ?? (t.id === "list" ? t.props.items[0] : t.id === "bar_chart" ? t.props.bars.map((b) => b.label).join(" vs ") : t.props.steps[0].text);
    case "stat":
      return `${t.props.prefix ?? ""}${t.props.value}${suffixText(t.props.suffix)} ${t.props.label}`.trim();
    case "versus":
      return t.props.title ?? `${t.props.left.label} vs ${t.props.right.label}`;
    case "chat":
      return t.props.messages[0].text;
    case "counter":
      return t.props.caption ?? t.props.panels.map((p) => `${p.label} ${p.value}`).join(" / ");
  }
}

/** A suffix as shown: words get a space ("2.5 million"), symbols don't ("92%"). */
export function suffixText(suffix?: string): string {
  return suffix ? (/^\p{L}/u.test(suffix) ? ` ${suffix}` : suffix) : "";
}

/** The planner's catalog, one line per template. */
export function templateCatalogText(format?: string): string {
  return TEMPLATE_IDS.map((id) => {
    const t = TEMPLATES[id];
    const first = format && (t.formats.includes(format) || t.formats.includes("*")) ? " (good for this format)" : "";
    return `- ${id}: ${t.use}; ${t.minSeconds}-${t.maxSeconds} s; props ${t.shape}${first}`;
  }).join("\n");
}

/** Theme colors (Remotion and the Make page's chip). */
export function themeColors(theme: TemplateTheme = "dark", color: BoldColor = "blue") {
  if (theme === "light") {
    return { bg: "#F4F1EA", bg2: "#E8E2D4", ink: "#15151B", sub: "#55565E", accent: "#B98A12", accentInk: "#FFFFFF", panel: "#FFFFFF", line: "rgba(21,21,27,0.14)", mine: "#2F7BF6", theirs: "#E3DED2" };
  }
  if (theme === "bold") {
    const c = BOLD_COLORS[color] ?? BOLD_COLORS.blue;
    return { bg: c, bg2: shade(c, -0.28), ink: "#FFFFFF", sub: "rgba(255,255,255,0.82)", accent: "#FFFFFF", accentInk: c, panel: "rgba(0,0,0,0.2)", line: "rgba(255,255,255,0.3)", mine: "#FFFFFF", theirs: "rgba(0,0,0,0.25)" };
  }
  return { bg: "#14141A", bg2: "#06060A", ink: "#F0F1F3", sub: "#B7BBC2", accent: "#E5B83A", accentInk: "#17130A", panel: "#1C1C24", line: "rgba(240,241,243,0.12)", mine: "#2F7BF6", theirs: "#1C1C24" };
}

/** A hex color made lighter (+) or darker (−). */
function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(Math.max(0, Math.min(255, amount < 0 ? v * (1 + amount) : v + (255 - v) * amount))));
  return `#${ch.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}
