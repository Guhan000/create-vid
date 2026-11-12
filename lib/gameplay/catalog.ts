import { publicObjectUrl } from "@/lib/r2/public-url";

export type GameplayGameId =
  | "subway-surfer"
  | "temple-run"
  | "minecraft"
  | "gta-5"
  | "steep-surfing";

export type GameplayClip = {
  id: string;
  gameId: GameplayGameId;
  label: string;
  objectKey: string;
  durationSeconds: 30;
};

export type GameplayGame = {
  id: GameplayGameId;
  label: string;
  description: string;
  clips: GameplayClip[];
};

const GAMEPLAY_ASSET_KEYS: Record<GameplayGameId, string> = {
  "subway-surfer": "subway",
  "temple-run": "temple",
  minecraft: "minecraft",
  "gta-5": "gta",
  "steep-surfing": "steep",
};

function clipsForGame(gameId: GameplayGameId): GameplayClip[] {
  const assetKey = GAMEPLAY_ASSET_KEYS[gameId];
  return Array.from({ length: 5 }, (_, index) => {
    const clipNumber = index + 1;
    return {
      id: `${gameId}-${clipNumber}`,
      gameId,
      label: `Video ${clipNumber}`,
      objectKey: `gameplay/${assetKey}/${assetKey}_${clipNumber}_9-16.mp4`,
      durationSeconds: 30,
    };
  });
}

export const GAMEPLAY_GAMES: GameplayGame[] = [
  {
    id: "subway-surfer",
    label: "Subway Surfer",
    description: "Fast lane switches, coins, and chase pacing.",
    clips: clipsForGame("subway-surfer"),
  },
  {
    id: "temple-run",
    label: "Temple Run",
    description: "Endless-run jumps, turns, and hazard beats.",
    clips: clipsForGame("temple-run"),
  },
  {
    id: "minecraft",
    label: "Minecraft",
    description: "Block-world movement, mining, and build moments.",
    clips: clipsForGame("minecraft"),
  },
  {
    id: "gta-5",
    label: "GTA 5",
    description: "Open-world driving and cinematic action loops.",
    clips: clipsForGame("gta-5"),
  },
  {
    id: "steep-surfing",
    label: "Steep Surfing",
    description: "High-motion surf gameplay for energetic narration.",
    clips: clipsForGame("steep-surfing"),
  },
];

export const DEFAULT_GAMEPLAY_GAME_ID: GameplayGameId = GAMEPLAY_GAMES[0].id;
export const DEFAULT_GAMEPLAY_CLIP_ID = GAMEPLAY_GAMES[0].clips[0].id;

export function getGameplayGameById(id: string | null | undefined): GameplayGame | null {
  return GAMEPLAY_GAMES.find((game) => game.id === id) ?? null;
}

export function getGameplayClipById(id: string | null | undefined): GameplayClip | null {
  if (!id) return null;
  for (const game of GAMEPLAY_GAMES) {
    const clip = game.clips.find((candidate) => candidate.id === id);
    if (clip) return clip;
  }
  return null;
}

export function isGameplayGameId(id: string | null | undefined): id is GameplayGameId {
  return Boolean(id && getGameplayGameById(id));
}

export function isGameplayClipId(id: string | null | undefined): boolean {
  return Boolean(getGameplayClipById(id));
}

export function buildGameplayPreviewPath(clipId: string): string {
  return `/api/gameplay/clips/${encodeURIComponent(clipId)}`;
}

/**
 * Picker tile preview: a 5s, 360x640 loop (~0.3-1MB) and its first-frame
 * poster, stored as `gameplay-preview/<name>.mp4|.webp` under the dashboard
 * asset base. Renders always use the full clip (objectKey).
 * gameplay/subway/subway_1_9-16.mp4 -> subway_1
 */
export function gameplayPreviewName(clip: GameplayClip): string {
  const file = clip.objectKey.split("/").pop() ?? clip.id;
  return file.replace(/_9-16\.mp4$/, "");
}

export function resolveGameplayClipUrl(clip: GameplayClip): string {
  const publicBaseUrl = process.env.R2_PUBLIC_BASE_URL;
  if (!publicBaseUrl) {
    throw new Error("Missing R2_PUBLIC_BASE_URL for gameplay clips.");
  }
  return publicObjectUrl(publicBaseUrl, clip.objectKey);
}
