/**
 * R2 keys for user-uploaded images (AI Film references, AI Clip frames and
 * references): `references/{userId}/{uuid}.{ext}`, next to the existing
 * `generations/{userId}/...` prefix. Keys are unguessable (random UUID), and
 * a key is only accepted back from its owner. Pure, shared by the upload
 * route and the server-side validator.
 */

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}";

export function referencePrefix(userId: string): string {
  return `references/${userId}/`;
}

export function buildReferenceKey(userId: string, id: string, extension: "png" | "jpg" | "webp"): string {
  return `${referencePrefix(userId)}${id}.${extension}`;
}

/** True only for a key this user's upload route could have produced. */
export function isOwnReferenceKey(userId: string, objectKey: string): boolean {
  if (!new RegExp(`^${UUID}$`, "i").test(userId)) return false;
  return new RegExp(`^references/${userId}/${UUID}\\.(png|jpg|webp)$`, "i").test(objectKey);
}
