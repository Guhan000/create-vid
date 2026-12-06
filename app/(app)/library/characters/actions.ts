"use server";

/**
 * Saved characters (R3 · C2): make, edit, make again, archive, and Save
 * character from a finished video. The engine makes the pictures and the
 * voice sample and holds the credits; here the user, the input and the
 * balance are checked first, so the price shown is the price held.
 */
import { revalidatePath } from "next/cache";

export type CharacterActionResult<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function session() {
  const [{ getStudioUser }, { getStudioD1 }] = await Promise.all([import("@/lib/auth/session"), import("@/lib/db/runtime")]);
  const user = await getStudioUser();
  if (!user) return null;
  return { user, d1: await getStudioD1() };
}

function fail(err: unknown, fallback: string): { ok: false; error: string } {
  const name = err instanceof Error ? err.name : "";
  if (name === "EngineUnavailable" || name === "EngineRefused") return { ok: false, error: (err as Error).message };
  console.error("[characters]", fallback, err);
  return { ok: false, error: fallback };
}

/** Starts the job, after checking the balance covers its price. A failed start marks the character failed. */
async function startJob(s: NonNullable<Awaited<ReturnType<typeof session>>>, id: string, remake: { images: boolean; voice: boolean }): Promise<CharacterActionResult> {
  const [C, { characterAssets, characterCredits }, { engine }, { refreshAccount }] = await Promise.all([
    import("@/lib/studio/characters"),
    import("@/lib/engine/character-assets"),
    import("@/lib/studio/engine-client"),
    import("@/lib/credits/ledger"),
  ]);
  const c = await C.getCharacter(s.d1, s.user.id, id);
  if (!c) return { ok: false, error: "Character not found." };
  const price = characterCredits(characterAssets({ id: c.id, name: c.name, look: c.look, voiceId: c.voiceId, photoKeys: c.photoKeys }, { userId: s.user.id, runId: "price", mediaBaseUrl: "https://media.invalid" }, remake));
  const account = await refreshAccount(s.d1, s.user.id).catch(() => null);
  if (account && account.balance < price) {
    await C.finishCharacter(s.d1, s.user.id, id, { ok: false, error: `Not enough credits. This needs ${price} credits, you have ${account.balance}.` });
    return { ok: false, error: `This needs ${price} credits. You have ${account.balance}.` };
  }
  try {
    await engine.character(id, s.user.id, { runId: crypto.randomUUID().slice(0, 8), ...remake });
    return { ok: true };
  } catch (err) {
    await C.finishCharacter(s.d1, s.user.id, id, { ok: false, error: "Couldn't start making this character. Try again." });
    return fail(err, "Couldn't start making this character. Try again.");
  }
}

/** A new character: photos with consent, or a described look, and a voice. */
export async function createCharacterAction(raw: { name?: string; look?: string; voiceId?: string | null; photos?: string[]; consent?: boolean }): Promise<CharacterActionResult<{ id: string }>> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in to make a character." };
  const [{ checkCharacter, createCharacter }, { engineConfigured }] = await Promise.all([import("@/lib/studio/characters"), import("@/lib/studio/engine-client")]);
  if (!engineConfigured()) return { ok: false, error: "Video making isn't switched on here yet." };
  const checked = checkCharacter(s.user.id, raw);
  if (!checked.ok) return checked;
  try {
    const id = await createCharacter(s.d1, s.user.id, checked.input);
    const started = await startJob(s, id, { images: true, voice: Boolean(checked.input.voiceId) });
    revalidatePath("/library");
    return started.ok ? { ok: true, id } : started;
  } catch (err) {
    return fail(err, "Couldn't make that character. Try again.");
  }
}

/** Name, look and voice. A new look makes new pictures; a new voice, a new sample. */
export async function updateCharacterAction(id: string, edits: { name?: string; look?: string; voiceId?: string | null }): Promise<CharacterActionResult<{ remade: boolean }>> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in again." };
  if (!UUID.test(id)) return { ok: false, error: "Character not found." };
  const C = await import("@/lib/studio/characters");
  try {
    const r = await C.updateCharacter(s.d1, s.user.id, id, edits);
    if (!r.ok) return r;
    let remade = false;
    if (r.remake.images || r.remake.voice) {
      if (await C.startRemake(s.d1, s.user.id, id)) {
        const started = await startJob(s, id, r.remake);
        if (!started.ok) return started;
        remade = true;
      }
    }
    revalidatePath("/library");
    return { ok: true, remade };
  } catch (err) {
    return fail(err, "Couldn't save that. Try again.");
  }
}

/** Makes the pictures and the voice sample again. */
export async function regenerateCharacterAction(id: string): Promise<CharacterActionResult> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in again." };
  if (!UUID.test(id)) return { ok: false, error: "Character not found." };
  const C = await import("@/lib/studio/characters");
  const c = await C.getCharacter(s.d1, s.user.id, id);
  if (!c) return { ok: false, error: "Character not found." };
  if (!(await C.startRemake(s.d1, s.user.id, id))) return { ok: false, error: "This character is already being made." };
  const started = await startJob(s, id, { images: true, voice: Boolean(c.voiceId) });
  revalidatePath("/library");
  return started;
}

export async function archiveCharacterAction(id: string, archived: boolean): Promise<CharacterActionResult> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in again." };
  if (!UUID.test(id)) return { ok: false, error: "Character not found." };
  const { archiveCharacter } = await import("@/lib/studio/characters");
  if (!(await archiveCharacter(s.d1, s.user.id, id, archived))) return { ok: false, error: "Character not found." };
  revalidatePath("/library");
  return { ok: true };
}

/** **Save character** on a finished video's cast list (D13). */
export async function saveCharacterAction(episodeId: string, castId: string): Promise<CharacterActionResult<{ id: string }>> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in again." };
  if (!UUID.test(episodeId) || typeof castId !== "string" || castId.length > 64) return { ok: false, error: "That character isn't in this video." };
  const { saveFromVideo } = await import("@/lib/studio/characters");
  try {
    const r = await saveFromVideo(s.d1, s.user.id, episodeId, castId);
    if (r.ok) revalidatePath("/library");
    return r;
  } catch (err) {
    return fail(err, "Couldn't save that character. Try again.");
  }
}

/** A character's job status, for the library to follow while it is being made. */
export async function characterStatusAction(id: string): Promise<CharacterActionResult<{ status: string; error: string | null }>> {
  const s = await session();
  if (!s) return { ok: false, error: "Sign in again." };
  if (!UUID.test(id)) return { ok: false, error: "Character not found." };
  const { getCharacter } = await import("@/lib/studio/characters");
  const c = await getCharacter(s.d1, s.user.id, id);
  return c ? { ok: true, status: c.status, error: c.error } : { ok: false, error: "Character not found." };
}
